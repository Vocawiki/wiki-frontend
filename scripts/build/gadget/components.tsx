// oxlint-disable react/only-export-components

import { cn } from 'cn'

import { BlockAxisCenteredInline } from '~/components/ui/block-axis-centered'
import { RawWikitext } from '~/components/wikitext/utils'

import { compileComponent } from '../compilers'

export function renderGadgetProfile({
	name,
	description,
	defaultEnabled,
	hasExternalResource,
}: {
	name: string
	description?: string
	defaultEnabled?: boolean
	hasExternalResource?: boolean
}) {
	return compileComponent(
		<GadgetProfile
			name={name}
			defaultEnabled={defaultEnabled}
			hasExternalResource={hasExternalResource}
		>
			{description}
		</GadgetProfile>,
	)
}

function GadgetProfile({
	name,
	defaultEnabled,
	hasExternalResource,
	children,
}: {
	name: string
	defaultEnabled?: boolean
	hasExternalResource?: boolean
	children?: string
}) {
	const hasSup = defaultEnabled || hasExternalResource
	return (
		<>
			<RawWikitext content={name} />
			{hasSup && (
				<BlockAxisCenteredInline className="gap-0.5">
					{defaultEnabled && <Badge>默认</Badge>}
					{hasExternalResource && <Badge external>外部</Badge>}
				</BlockAxisCenteredInline>
			)}{' '}
			{children && (
				<small className="text-sm text-subtle">
					<RawWikitext content={children} />
				</small>
			)}
		</>
	)
}

function Badge({ children, external }: { children: React.ReactNode; external?: boolean }) {
	return (
		<span
			className={cn(
				'inline-block rounded-sm px-1 py-0.75 text-xs leading-none',
				external
					? 'bg-(--background-color-warning-subtle) text-(--color-warning)'
					: 'bg-(--background-color-neutral) text-subtle',
			)}
		>
			{children}
		</span>
	)
}
