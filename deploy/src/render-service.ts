/**
 * 发布渲染服务：构建镜像 → 推到GHCR → 让部署服务器换容器。
 *
 * 这些步骤原来是一串写在workflow里的内联bash，改成TypeScript是为了能校验参数、
 * 与其他部署共用同一套标签规则，出错时也有像样的报错。
 *
 * 用法：
 * ```sh
 * pnpm --filter @vocawiki/deploy run deploy:render-service --tag v2026.1213.1400
 * ```
 */
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

import * as z from 'zod'

import { toReleaseVersion } from './release-tag'

const REPO_ROOT = fileURLToPath(new URL('../..', import.meta.url))
const DOCKERFILE = 'render-service/Dockerfile'
const IMAGE_NAME = 'render-service'
const REGISTRY = 'ghcr.io'

/** 部署服务器是同步重建容器的，拉镜像可能较久 */
const REDEPLOY_TIMEOUT_MS = 600_000
const REDEPLOY_ATTEMPTS = 3
const REDEPLOY_RETRY_DELAY_MS = 5000

const envSchema = z.object({
	/** 形如`vocawiki/wiki-frontend` */
	GITHUB_REPOSITORY: z.string().min(1),
	/** 形如`https://github.com` */
	GITHUB_SERVER_URL: z.string().min(1),
	GITHUB_ACTOR: z.string().min(1).optional(),
	GITHUB_TOKEN: z.string().min(1),
	RENDER_SERVICE_DEPLOY_URL: z.url(),
	RENDER_SERVICE_DEPLOY_SECRET: z.string().min(1),
})

const { values: args } = parseArgs({
	args: process.argv,
	options: {
		tag: {
			type: 'string',
		},
		help: {
			type: 'boolean',
			short: 'h',
		},
	},
	strict: true,
	allowPositionals: true,
})

if (args.help) {
	console.log('参数:')
	console.log('      --tag <val>  发布标签（如v2026.1213.1400），默认取GITHUB_REF_NAME')
	console.log('  -h, --help       显示帮助')
} else {
	await main(args.tag)
}

async function main(tagArg: string | undefined) {
	const tag = tagArg ?? process.env.GITHUB_REF_NAME
	assert(tag, '必须提供发布标签')
	const version = toReleaseVersion(tag)
	const env = envSchema.parse(process.env)

	const image = `${REGISTRY}/${repositoryOwner(env.GITHUB_REPOSITORY)}/${IMAGE_NAME}:${version}`

	await dockerLogin(env)
	await dockerBuild({
		image,
		version,
		sourceUrl: `${env.GITHUB_SERVER_URL}/${env.GITHUB_REPOSITORY}`,
	})
	await dockerPush(image)
	await requestRedeploy({ env, version })

	console.log(`✅ 渲染服务已发布：${image}`)
}

/** GHCR 的路径是小写的，所以owner要转小写 */
function repositoryOwner(repository: string): string {
	return repository.split('/')[0]!.toLowerCase()
}

async function dockerLogin(env: z.output<typeof envSchema>): Promise<void> {
	console.log(`🔑 登录 ${REGISTRY}…`)
	await docker(
		['login', REGISTRY, '--username', env.GITHUB_ACTOR ?? 'github-actions', '--password-stdin'],
		{ input: env.GITHUB_TOKEN },
	)
}

async function dockerBuild({ image, version, sourceUrl }: BuildOptions): Promise<void> {
	console.log(`🔨 构建 ${image}…`)
	await docker([
		'build',
		'-f',
		DOCKERFILE,
		// Docker 29 默认生成 attestation manifest 与 OCI 索引，GHCR 推送这类镜像会返回 denied
		'--provenance=false',
		'--sbom=false',
		'--build-arg',
		`VERSION=${version}`,
		// source标签要在推送（发布）时就带上，GHCR据此把包链接到仓库、让包继承仓库权限
		'--label',
		`org.opencontainers.image.source=${sourceUrl}`,
		'-t',
		image,
		'.',
	])
}

async function dockerPush(image: string): Promise<void> {
	console.log(`🚚 推送 ${image}…`)
	await docker(['push', image])
}

interface BuildOptions {
	image: string
	version: string
	/** 仓库地址，写进镜像的source标签 */
	sourceUrl: string
}

/** 跑一条docker命令，输出直接进当前日志；失败即抛错 */
async function docker(args: string[], { input }: { input?: string } = {}): Promise<void> {
	const child = spawn('docker', args, {
		cwd: REPO_ROOT,
		// 需要往stdin喂密码时改成pipe，其余情况让docker直接输出到日志
		stdio: [input === undefined ? 'inherit' : 'pipe', 'inherit', 'inherit'],
	})
	if (input !== undefined) {
		child.stdin?.end(input)
	}
	const status = await new Promise<number | null>((resolve, reject) => {
		child.once('error', reject)
		child.once('close', resolve)
	})
	assert.equal(status, 0, `docker ${args[0]} 失败，退出码：${status}`)
}

async function requestRedeploy({
	env,
	version,
	attempt = 1,
}: {
	env: z.output<typeof envSchema>
	version: string
	/** 当前是第几次尝试 */
	attempt?: number
}): Promise<void> {
	const url = `${env.RENDER_SERVICE_DEPLOY_URL.replace(/\/+$/u, '')}/hooks/deploy`
	const body = JSON.stringify({ tag: version })

	try {
		const response = await fetch(url, {
			method: 'POST',
			headers: {
				authorization: `Bearer ${env.RENDER_SERVICE_DEPLOY_SECRET}`,
				'content-type': 'application/json',
			},
			body,
			signal: AbortSignal.timeout(REDEPLOY_TIMEOUT_MS),
		})
		const responseBody = await response.text()
		assert(response.ok, `部署服务器返回${response.status}：${responseBody}`)
		console.log(`✅ 部署服务器已受理：${responseBody}`)
	} catch (error) {
		// 部署是幂等的（同版本重复部署会返回changed: false），重试没有副作用
		if (attempt >= REDEPLOY_ATTEMPTS) {
			throw error
		}
		console.warn(
			`部署请求失败（第${attempt}/${REDEPLOY_ATTEMPTS}次），${REDEPLOY_RETRY_DELAY_MS / 1000}秒后重试：${errorMessage(error)}`,
		)
		await sleep(REDEPLOY_RETRY_DELAY_MS)
		await requestRedeploy({ env, version, attempt: attempt + 1 })
	}
}

function errorMessage(error: unknown): string {
	return Error.isError(error) ? error.message : String(error)
}
