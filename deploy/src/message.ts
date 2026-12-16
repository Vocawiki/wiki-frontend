import { REPO_NAME } from '@vocawiki/constants'

import type { DeploymentContext } from './types'

export function deploymentSpecifier({ runId, commitSha, releaseTag }: DeploymentContext): string {
	const commitLink = `[[git:${REPO_NAME}/commit/${commitSha}|${commitSha.slice(0, 7)}]]`
	return `（版本：${releaseTag ? `${releaseTag}（${commitLink}）` : commitLink}${
		runId ? `；本次任务：[[git:${REPO_NAME}/actions/runs/${runId}|${runId}]]` : ''
	}）`
}
