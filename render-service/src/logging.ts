import process from 'node:process'

import { createConsola, type ConsolaInstance } from 'consola'

export type Logger = ConsolaInstance

export type LogLevelName = 'silent' | 'error' | 'warn' | 'info' | 'debug' | 'trace'

/**
 * consola的级别是数字，这里显式映射，避免依赖内部的`LogLevels`常量。
 * 与consola一致：0=error/warn之上都算错误级别，3=info，4=debug，5=trace。
 */
const LOG_LEVELS: Record<LogLevelName, number> = {
	silent: -999,
	error: 0,
	warn: 1,
	info: 3,
	debug: 4,
	trace: 5,
}

export interface LoggerOptions {
	readonly level?: number
	readonly tag?: string
}

/**
 * 创建日志器。
 *
 * `info`及以下写到stdout，`warn`及以上写到stderr（由consola的BasicReporter分流），
 * 容器里 `docker logs` 与采集器都能按流区分正常输出与错误输出。
 */
export function createLogger(options: LoggerOptions = {}): Logger {
	const level = options.level ?? LOG_LEVELS.info

	const logger = createConsola({
		level,
		stdout: process.stdout,
		stderr: process.stderr,
		formatOptions: {
			colors: process.stdout.isTTY,
			date: true,
			compact: false,
		},
	})

	return options.tag ? logger.withTag(options.tag) : logger
}

export function logLevelFromName(name: LogLevelName): number {
	return LOG_LEVELS[name]
}
