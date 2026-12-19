/**
 * 为最新提交打上符合项目规范的发布标签：
 * `v<年>.<月日>.<时分>`（UTC+8、24小时制，月日与时分均两位补零），
 * 例如`v2026.1213.1400`。
 *
 * 用法：`pnpm run tag`。脚本只创建本地标签，推送后才会触发部署。
 */
import { execFile } from 'node:child_process'

const now = Temporal.Now.zonedDateTimeISO('+08:00')
const pad2 = (value: number) => value.toString().padStart(2, '0')

const tag = `v${now.year.toString().padStart(4, '0')}.${pad2(now.month)}${pad2(now.day)}.${pad2(now.hour)}${pad2(now.minute)}`

try {
	const commit = await git(['rev-parse', '--short', 'HEAD'])
	await git(['tag', tag, 'HEAD'])
	console.log(`已为最新提交 ${commit} 打上标签 ${tag}`)
	console.log(`推送到远端即可触发部署：git push origin ${tag}`)
} catch (error) {
	console.error(error instanceof Error ? error.message : error)
	process.exitCode = 1
}

function git(args: string[]): Promise<string> {
	return new Promise((resolve, reject) => {
		execFile('git', args, { encoding: 'utf-8' }, (error, stdout, stderr) => {
			if (error) {
				const detail = stderr.trim()
				reject(
					new Error(`git ${args.join(' ')} 失败${detail ? `：${detail}` : ''}`, {
						cause: error,
					}),
				)
				return
			}
			resolve(stdout.trim())
		})
	})
}
