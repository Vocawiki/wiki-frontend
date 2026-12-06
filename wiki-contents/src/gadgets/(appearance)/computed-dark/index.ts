import type * as DarkReaderNamespace from 'darkreader'
const root = document.documentElement
const rootClassList = root.classList
const clientColorScheme = matchMedia('(prefers-color-scheme: dark)')

let DarkReader:
	| Pick<typeof DarkReaderNamespace, 'disable' | 'enable' | 'isEnabled' | 'setFetchMethod'>
	| undefined

function isSiteDark(systemIsDark: boolean): boolean {
	if (rootClassList.contains('skin-theme-clientpref-os')) {
		return systemIsDark
	}
	if (rootClassList.contains('skin-theme-clientpref-night')) {
		return true
	}
	return false
}

async function toggleDarkReader(enabled: boolean, signal: AbortSignal): Promise<void> {
	if (!DarkReader) {
		if (!enabled) return
		// 这样做是为了使摇树优化生效，如果日后打包器更加智能了则不需要解构再聚合
		const { disable, enable, isEnabled, setFetchMethod } = await import('darkreader')
		DarkReader = {
			disable,
			enable,
			isEnabled,
			setFetchMethod,
		}
	}

	if (signal.aborted) return

	if (enabled === DarkReader.isEnabled()) return

	if (enabled) {
		DarkReader.setFetchMethod(fetch)
		DarkReader.enable({})
		return
	}
	DarkReader.disable()
}

let controller: AbortController | undefined

function evaluate(systemIsDark = clientColorScheme.matches) {
	const siteIsDark = isSiteDark(systemIsDark)
	controller?.abort()
	controller = new AbortController()
	void toggleDarkReader(siteIsDark, controller.signal).catch(console.error)
}

function listen() {
	clientColorScheme.addEventListener('change', ({ matches: systemIsDark }) => {
		evaluate(systemIsDark)
	})
	new MutationObserver(() => evaluate()).observe(root, {
		attributes: true,
		attributeFilter: ['class'],
	})
}

evaluate()
listen()
