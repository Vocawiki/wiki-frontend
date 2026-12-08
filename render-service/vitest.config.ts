import { defineConfig } from 'vitest/config'

export default defineConfig({
	test: {
		include: ['test/**/*.test.ts'],
		environment: 'node',
		// 每个测试文件一个进程，避免共享模块状态
		pool: 'forks',
		reporters: ['default'],
	},
})
