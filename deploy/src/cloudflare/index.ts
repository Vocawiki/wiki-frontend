import Cloudflare from 'cloudflare'

import { getCfDeployConfig } from '../config'
import type { AssetsState } from '../types'
import { deployWorker } from './worker-deploy'

export function deployCloudflareWorker(previousAssetsState: AssetsState): Promise<AssetsState> {
	const client = new Cloudflare({ apiToken: getCfDeployConfig().apiToken })
	const newAssetsState = deployWorker({ client, previousAssetsState })
	return newAssetsState
}
