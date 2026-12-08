'use client'

import { cn } from 'cn'
import type { ComponentProps, ReactNode, SelectHTMLAttributes } from 'react'

/**
 * shadcn/ui 风格的最小控件集。
 *
 * 只实现AutoForm需要的那几个：开发预览自己不引入Radix，
 * 少一堆依赖，也少一套与站点主题冲突的样式变量。
 */

export function Label({ className, ...props }: ComponentProps<'label'>) {
	// 通用Label组件，与控件的关联由调用方通过htmlFor给出
	// oxlint-disable-next-line jsx-a11y/label-has-associated-control
	return <label className={cn('text-sm font-semibold', className)} {...props} />
}

export function Input({ className, ...props }: ComponentProps<'input'>) {
	return <input className={cn('af-input', className)} {...props} />
}

export interface CheckboxProps extends Omit<ComponentProps<'input'>, 'onChange' | 'type'> {
	readonly checked: boolean
	readonly onCheckedChange?: (checked: boolean) => void
}

export function Checkbox({ checked, onCheckedChange, className, ...props }: CheckboxProps) {
	return (
		<input
			type="checkbox"
			className={cn('size-4', className)}
			checked={checked}
			onChange={(event) => onCheckedChange?.(event.currentTarget.checked)}
			{...props}
		/>
	)
}

interface SelectOption {
	readonly value: string
	readonly label: string
}

export interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'onChange'> {
	readonly options: readonly SelectOption[]
	readonly onValueChange?: (value: string) => void
}

export function Select({ options, onValueChange, className, ...props }: SelectProps) {
	return (
		<select
			className={cn('af-input af-select', className)}
			onChange={(event) => onValueChange?.(event.currentTarget.value)}
			{...props}
		>
			{options.map((option) => (
				<option key={option.value} value={option.value}>
					{option.label}
				</option>
			))}
		</select>
	)
}

export interface ButtonProps extends ComponentProps<'button'> {
	readonly variant?: 'default' | 'outline' | 'ghost'
}

export function Button({ variant = 'default', className, ...props }: ButtonProps) {
	// 默认button，需要提交时由调用方传type="submit"覆盖
	return (
		<button
			type="button"
			className={cn('af-button', `af-button--${variant}`, className)}
			{...props}
		/>
	)
}

export function FieldError({ children }: { children: ReactNode }) {
	return <div className="text-sm text-(--color-error)">{children}</div>
}
