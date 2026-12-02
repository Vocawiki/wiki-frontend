const uselessKeyPrefixes = [
	'AnnTool-localObjectStorage/AnnTools-libCachedCode',
	'RandomSong-CatsData-',
]

function isUseless(key: string): boolean {
	return uselessKeyPrefixes.some((prefix) => key.startsWith(prefix))
}

export function cleanLocalStorage() {
	const keysToRemove: string[] = []

	for (let i = 0; i < localStorage.length; i++) {
		const key = localStorage.key(i)!
		if (isUseless(key)) {
			keysToRemove.push(key)
		}
	}

	keysToRemove.forEach((key) => localStorage.removeItem(key))
}
