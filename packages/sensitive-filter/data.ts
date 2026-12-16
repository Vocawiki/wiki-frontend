import assert from 'node:assert/strict'
import fs from 'node:fs/promises'

import { convertPathToPattern, globby } from 'globby'
import { Mint } from 'mint-filter'
import PQueue from 'p-queue'

import { graphemesOf } from '@vocawiki/utils/string'

// TODO: 有些词库用到的格式不一样，比如有的用到了“*”，这里没处理

/** 行 -> 出现次数 */
const lines = new Map<string, number>()
const queue = new PQueue({ concurrency: 16 }) // 防止内存占用过高
const txtFilePaths = await globby(
	`${convertPathToPattern(import.meta.dirname)}/konsheng-sensitive-lexicon/**/*.txt`,
)
assert(txtFilePaths.length > 0, '未找到任何敏感词库')

async function processFile(path: string) {
	const content = await fs.readFile(path, 'utf-8')
	for (const rawLine of content.split('\n')) {
		const line = rawLine.replace(/^\s+|\s*#.*|\s+$/u, '').toLowerCase()
		if (line === '') continue
		if (/^(?:\d{1,3}|[a-z])$/iu.test(line)) {
			// 过于严格
			continue
		}
		const previousCount = lines.get(line)
		lines.set(line, previousCount ? previousCount + 1 : 1)
	}
}

await queue.addAll(txtFilePaths.map((path) => () => processFile(path)))

const words: string[] = []
const orderedLines = new Map<string, string[]>()
const unorderedLines = new Map<string, string[]>()

for (const [line, count] of lines) {
	const [, secondGrapheme] = graphemesOf(line)

	if (secondGrapheme === undefined && count < 3) {
		// 一行只有一个字，且这个字在词库的出现次数小于3次，意味着很可能会有误伤
		continue
	}

	// 容易误伤
	// const orderedCombination = line.split(' ')
	// if (orderedCombination.length > 1) {
	// 	orderedLines.set(line, orderedCombination)
	// 	continue
	// }
	//
	// const unorderedCombination = line.split('+')
	// if (unorderedCombination.length > 1) {
	// 	unorderedLines.set(line, unorderedCombination)
	// 	continue
	// }
	const orderedCombination = line.split('+')
	if (orderedCombination.length > 1) {
		orderedLines.set(line, orderedCombination)
		continue
	}

	words.push(line)
}

const mint = new Mint(words)

for (const [line, parts] of orderedLines.entries()) {
	if (!mint.verify(line)) {
		// words词库已经涵盖combinations词库了
		orderedLines.delete(line)
	}
	if (parts.length < 3 && parts.every((part) => /^[a-z]$/u.test(part))) {
		// 太容易误伤
		orderedLines.delete(line)
	}
}

for (const [line, parts] of unorderedLines.entries()) {
	if (!mint.verify(line)) {
		// words词库已经涵盖combinations词库了
		unorderedLines.delete(line)
	}
	if (parts.length < 3 && parts.every((part) => /^[a-z]$/u.test(part))) {
		// 太容易误伤
		orderedLines.delete(line)
	}
}

const orderedCombinations: string[][] = [...orderedLines.values()]
const unorderedCombinations: string[][] = [...unorderedLines.values()]

export { mint, orderedCombinations, unorderedCombinations }
