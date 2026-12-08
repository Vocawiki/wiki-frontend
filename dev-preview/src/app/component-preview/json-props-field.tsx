import { Button, Label } from '../../components/ui'

interface JsonPropsFieldProps {
	readonly value: string
	readonly onChange: (value: string) => void
	readonly onSubmit: () => void
}

export function JsonPropsField({ value, onChange, onSubmit }: JsonPropsFieldProps) {
	return (
		<div>
			<Label htmlFor="component-preview-json">props（JSON 对象）</Label>
			<textarea
				id="component-preview-json"
				className="af-input af-textarea"
				rows={8}
				value={value}
				onChange={(event) => onChange(event.currentTarget.value)}
			/>
			<Button type="button" variant="outline" onClick={onSubmit}>
				用这份 JSON 渲染
			</Button>
		</div>
	)
}
