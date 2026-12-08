import { defineConfig } from 'rolldown'

import packageJson from './package.json' with { type: 'json' }

/**
 * 打包配置。
 *
 * 需求是"minify，但保留模块结构与标识符名称"：
 * - `preserveModules`：一个源文件一个输出文件，方便照着堆栈追回源码；
 * - `minify.compress`：压缩语法，但不做mangle；
 * - `minifyInternalExports: false`：默认开启时会把内部导出的名字改成单个字符，这里关掉。
 *
 * 只打包本包的代码，第三方依赖保持外部依赖（列表直接取自 package.json）：
 * ioredis等库是CommonJS，拆成模块后循环require会失效；
 * Elysia也会在运行时生成代码，打进同一个bundle容易出问题。
 * 运行时镜像因此需要 node_modules，由 `pnpm deploy --prod` 生成。
 */
const dependencies = Object.keys(packageJson.dependencies)

const isExternalDependency = (id: string) =>
	dependencies.some((dependency) => id === dependency || id.startsWith(`${dependency}/`))

export default defineConfig({
	input: 'src/main.ts',
	platform: 'node',
	external: isExternalDependency,
	output: {
		dir: 'dist',
		format: 'esm',
		preserveModules: true,
		preserveModulesRoot: 'src',
		entryFileNames: '[name].js',
		chunkFileNames: '[name].js',
		minify: {
			compress: true,
			mangle: false,
		},
		minifyInternalExports: false,
		sourcemap: true,
	},
})
