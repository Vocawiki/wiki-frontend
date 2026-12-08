import type { RegisteredComponent } from '../component/define'
import { exampleCard } from './example-card/index'

/**
 * 所有可用的组件。
 *
 * 新增组件：在 `src/components/<组件名>/index.ts` 里 `defineComponent`，然后加进这个数组。
 * 组件名即标签的 `use` 参数，必须满足XML Name（字母、数字、`_`、`-`、`.`、`:`，非ASCII字符也可）。
 */
export const components: readonly RegisteredComponent[] = [exampleCard]
