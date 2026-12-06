import { orderedCombinations, unorderedCombinations, mint } from './data'

function matchOrdered(str: string, parts: string[]): boolean {
	let lastIndex = 0

	for (const part of parts) {
		const index = str.indexOf(part, lastIndex)
		if (index === -1) return false
		lastIndex = index + part.length
	}

	return true
}

function matchUnordered(str: string, parts: string[]): boolean {
	let replaced = str

	for (const part of parts) {
		const newReplaced = replaced.replace(part, '\0')
		if (newReplaced === replaced) return false
		replaced = newReplaced
	}

	return true
}

export function isSensitive(str: string): boolean {
	str = str.replaceAll(/\s/gu, '').toLowerCase()

	if (str.length === 0) return false

	return (
		!mint.verify(str) ||
		orderedCombinations.some((parts) => matchOrdered(str, parts)) ||
		unorderedCombinations.some((parts) => matchUnordered(str, parts))
	)
}
