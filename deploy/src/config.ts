import * as z from 'zod'

export const DEPLOYMENT_STATE_PAGE_TITLE = 'MediaWiki:Deployment.json'

const cfWorkerDeployConfigSchema = z.object({
	accountId: z.string().min(1),
	apiToken: z.string().min(1),
	workerName: z.string().min(1),
	compatibilityDate: z.iso.date(),
	subdomain: z.string().min(1).optional(),
})
type CfWorkerDeployConfig = z.output<typeof cfWorkerDeployConfigSchema>

let deployConfig: CfWorkerDeployConfig | undefined

/**
 * Cloudflare的部署配置。
 *
 * 延迟解析：`--help`之类的操作不需要凭据，不该因为没配环境变量就报错。
 */
export function getCfDeployConfig(): CfWorkerDeployConfig {
	deployConfig ??= cfWorkerDeployConfigSchema.parse({
		accountId: process.env.CF_ACCOUNT_ID,
		apiToken: process.env.CF_API_TOKEN,
		workerName: process.env.CF_WORKER_NAME ?? 'assets',
		compatibilityDate: process.env.CF_WORKER_COMPATIBILITY_DATE ?? '2026-09-09',
		subdomain: process.env.CF_WORKER_SUBDOMAIN ?? undefined,
	})
	return deployConfig
}
