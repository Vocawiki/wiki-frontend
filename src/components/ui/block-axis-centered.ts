import { mergeProps } from '@base-ui/react/merge-props'
import { useRender } from '@base-ui/react/use-render'
import { cn } from 'cn'

export function BlockAxisCenteredInline({
	className,
	render,
	...props
}: useRender.ComponentProps<'span'>) {
	return useRender({
		defaultTagName: 'span',
		props: mergeProps<'span'>(
			{
				className: cn('inline-flex h-lh items-center align-top', className),
			},
			props,
		),
		render,
	})
}
