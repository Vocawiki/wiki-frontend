import { Label } from '../../components/ui'
import { RENDER_LANG_OPTIONS } from '../config'

export function LanguageField({
	value,
	onChange,
}: {
	value: string
	onChange: (value: string) => void
}) {
	return (
		<div className="flex items-center gap-2">
			<Label htmlFor="component-preview-language" className="shrink-0">
				内容语言
			</Label>
			<select
				id="component-preview-language"
				className="af-input af-select"
				value={value}
				onChange={(event) => onChange(event.currentTarget.value)}
			>
				{RENDER_LANG_OPTIONS.map((option) => (
					<option key={option} value={option}>
						{option}
					</option>
				))}
			</select>
		</div>
	)
}
