import Cloudflare from 'cloudflare'

import { getCfDeployConfig } from '../config'
import type { AssetsState } from '../types'
import { deployWorker } from './worker-deploy'

export function deployCloudflareWorker(
	previousAssetsState: AssetsState,
	{ dryRun }: { dryRun: boolean },
): Promise<AssetsState> {
	if (dryRun) {
		return deployWorker({ previousAssetsState, dryRun: true })
	}
	const client = new Cloudflare({ apiToken: getCfDeployConfig().apiToken })
	const newAssetsState = deployWorker({ client, previousAssetsState, dryRun })
	return newAssetsState
}
