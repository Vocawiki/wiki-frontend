const root = document.documentElement
const systemTheme = matchMedia('(prefers-color-scheme: dark)')

let enabled = false

function isDark() {
	return (
		root.classList.contains('skin-theme-clientpref-night') ||
		(root.classList.contains('skin-theme-clientpref-os') && systemTheme.matches)
	)
}

async function update() {
	if (isDark() === enabled) return

	const DarkReader = await import('https://cdn.jsdelivr.net/npm/darkreader@4.9.135/+esm')

	const dark = isDark()
	if (dark === enabled) return

	if (dark) {
		DarkReader.setFetchMethod(window.fetch);
		DarkReader.enable({})
	} else {
		DarkReader.disable()
	}

	enabled = dark
}

function sync() {
	void update().catch(console.error)
}

new MutationObserver(sync).observe(root, {
	attributes: true,
	attributeFilter: ['class'],
})

systemTheme.addEventListener('change', sync)

sync()
