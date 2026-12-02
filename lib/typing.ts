import type { Tag } from 'type-fest'

/**
 * 类型层面的“assert”，零运行时开销
 *
 * @example
 * import { IsEqual } from 'type-fest'
 *
 * function processByType(obj: { type: 'a' | 'b' | 'c' }) {
 * 	if (obj.type === 'a') {
 * 		// ...
 * 		return
 * 	} else if (obj.type === 'b') {
 * 		// ...
 * 		return
 * 	}
 * 	type _Check = Expect<IsEqual<typeof obj.type, 'c'>>
 * 	// ...
 * }
 */
export type Expect<T extends true> = T

/**
 * 常用于在泛型函数参数位置产生一个类型错误，并附带消息
 *
 * @example
 * type ValidateConfig<T> = T extends XXX ? {} : ErrorType<'参数不合法'>
 *
 * function defineConfig<T extends ConfigInput>(
 * 	input: T & ValidateConfig<T>
 * ): ValidatedConfig {
 * 	return input as ValidatedConfig
 * }
 */
export type ErrorType<Message> = Tag<'TypeErrorMessage', Message>
