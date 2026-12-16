/**
 * `dist/referenced-files.json`的类型声明。
 *
 * 那份JSON是构建产物（构建前不存在），所以在`exports`里用`types`条件指向本文件，
 * 让`pnpm run checktype`不必先构建。
 */
declare const referencedFiles: string[]
export default referencedFiles
