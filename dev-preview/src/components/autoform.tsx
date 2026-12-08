'use client'

import type {
	ArrayElementWrapperProps,
	ArrayWrapperProps,
	AutoFormFieldProps,
	AutoFormUIComponents,
	ExtendableAutoFormProps,
	FieldWrapperProps,
	ObjectWrapperProps,
	AutoFormFieldComponents,
} from '@autoform/react'
import { AutoForm as TanStackAutoForm, useFieldContext } from '@autoform/react/tanstack-form'
import { shake } from 'radashi'
import { useState, type ComponentProps, type ReactNode } from 'react'

import { Caption } from './caption'
import { Button, Checkbox, FieldError, Input, Label, Select } from './ui'

/**
 * AutoForm 的界面层。
 *
 * AutoForm 本身只负责"按schema生成字段"，控件长什么样由调用方提供；
 * 这里按官方shadcn集成的形状实现了一套，控件见 `ui.tsx`。
 */

function pad(value: number): string {
	return String(value).padStart(2, '0')
}

const HIDDEN_LABELS = new Set(['boolean', 'object', 'array'])
const HIDDEN_HELPER_TEXT = new Set(['object', 'array'])

function Form({ children, ...props }: ComponentProps<'form'>) {
	return (
		<form className="flex flex-col gap-(--space-sm)" {...props}>
			{children}
		</form>
	)
}

function FieldWrapper({ id, label, error, children, parsedField }: FieldWrapperProps) {
	const hideLabel = HIDDEN_LABELS.has(parsedField.type)
	const hideHelper = HIDDEN_HELPER_TEXT.has(parsedField.type)

	return (
		<div className="flex flex-col gap-(--space-xxs)">
			{hideLabel ? null : (
				<Label htmlFor={id}>
					{label}
					{parsedField.required ? <span className="text-(--color-error)"> *</span> : null}
				</Label>
			)}
			{children}
			{hideHelper ? null : (
				<>
					{parsedField.fieldConfig?.description ? (
						<Caption>{parsedField.fieldConfig.description}</Caption>
					) : null}
					{error ? <FieldError>{error}</FieldError> : null}
				</>
			)}
		</div>
	)
}

function ObjectWrapper({ label, children, parsedField }: ObjectWrapperProps) {
	return (
		<fieldset className="af-object">
			<legend className="af-object__legend">{label}</legend>
			{parsedField.fieldConfig?.description ? (
				<Caption>{parsedField.fieldConfig.description}</Caption>
			) : null}
			{children}
		</fieldset>
	)
}

function ArrayWrapper({
	label,
	error,
	children,
	onAddItem,
	inputProps,
	parsedField,
}: ArrayWrapperProps) {
	return (
		<div>
			<div className="af-array__header">
				<span className="af-label">
					{label}
					{parsedField.required ? <span className="text-(--color-error)"> *</span> : null}
				</span>
				<Button type="button" variant="outline" onClick={onAddItem} {...inputProps}>
					添加一项
				</Button>
			</div>
			{error ? <FieldError>{error}</FieldError> : null}
			{children}
		</div>
	)
}

function ArrayElementWrapper({ children, onRemove }: ArrayElementWrapperProps) {
	return (
		<div className="af-array__item">
			{children}
			<Button type="button" variant="ghost" onClick={onRemove}>
				删除
			</Button>
		</div>
	)
}

function ErrorMessage({ error }: { error: string }) {
	return <FieldError>{error}</FieldError>
}

function SubmitButton({ children }: { children: ReactNode }) {
	return <Button type="submit">{children}</Button>
}

function StringField({ id, inputProps, error }: AutoFormFieldProps) {
	const field = useFieldContext<string>()

	return (
		<Input
			id={id}
			name={field.name}
			value={field.state.value}
			onChange={(event) => field.handleChange(event.currentTarget.value)}
			onBlur={field.handleBlur}
			aria-invalid={error ? true : undefined}
			{...inputProps}
		/>
	)
}

function NumberField({ id, inputProps, error }: AutoFormFieldProps) {
	const field = useFieldContext<number>()
	const value = field.state.value
	const valueIsNaN = Number.isNaN(value)
	const [buffer, setBuffer] = useState<string>('')

	return (
		<Input
			id={id}
			name={field.name}
			type="number"
			value={valueIsNaN ? buffer : value.toString(10)}
			onChange={(event) => {
				const newBuffer = event.currentTarget.value
				const parsed = Number.parseInt(newBuffer, 10)
				setBuffer(Number.isNaN(parsed) ? newBuffer : '')
				field.handleChange(parsed)
			}}
			onBlur={field.handleBlur}
			aria-invalid={error ? true : undefined}
			{...inputProps}
		/>
	)
}

function BooleanField({ id, label, inputProps, parsedField }: AutoFormFieldProps) {
	const field = useFieldContext<boolean>()

	return (
		<div className="flex items-center gap-2">
			<Checkbox
				id={id}
				name={field.name}
				checked={field.state.value}
				onCheckedChange={(checked) => field.handleChange(checked)}
				onBlur={field.handleBlur}
				{...inputProps}
			/>
			<Label htmlFor={id}>
				{label}
				{parsedField.required ? <span className="text-(--color-error)"> *</span> : null}
			</Label>
		</div>
	)
}

function SelectField({ id, inputProps, error, parsedField }: AutoFormFieldProps) {
	const field = useFieldContext<string>()
	const options = (parsedField.options ?? []).map(([value, label]) => ({ value, label }))

	return (
		<Select
			id={id}
			name={field.name}
			options={options}
			value={field.state.value}
			onValueChange={(value) => field.handleChange(value)}
			onBlur={field.handleBlur}
			aria-invalid={error ? true : undefined}
			{...inputProps}
		/>
	)
}

function DateField({ id, inputProps, error }: AutoFormFieldProps) {
	const field = useFieldContext<Date | undefined>()
	const value = field.state.value instanceof Date ? toDateInputValue(field.state.value) : ''

	return (
		<Input
			id={id}
			name={field.name}
			type="date"
			value={value}
			onChange={(event) =>
				field.handleChange(
					event.currentTarget.value ? new Date(event.currentTarget.value) : undefined,
				)
			}
			onBlur={field.handleBlur}
			aria-invalid={error ? true : undefined}
			{...inputProps}
		/>
	)
}

function toDateInputValue(date: Date): string {
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

const UI_COMPONENTS: AutoFormUIComponents = {
	Form,
	FieldWrapper,
	ErrorMessage,
	SubmitButton,
	ObjectWrapper,
	ArrayWrapper,
	ArrayElementWrapper,
}

const FIELD_COMPONENTS: AutoFormFieldComponents = {
	string: StringField,
	number: NumberField,
	boolean: BooleanField,
	date: DateField,
	select: SelectField,
}

export function AutoForm<T extends Record<string, unknown> = Record<string, unknown>>({
	uiComponents,
	formComponents,
	...rest
}: ExtendableAutoFormProps<T>) {
	return (
		<TanStackAutoForm
			{...rest}
			uiComponents={{ ...UI_COMPONENTS, ...uiComponents }}
			formComponents={{ ...FIELD_COMPONENTS, ...(formComponents && shake(formComponents)) }}
		/>
	)
}
