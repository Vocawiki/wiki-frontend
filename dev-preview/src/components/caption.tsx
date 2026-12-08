import { cn } from 'cn'
import type React from 'react'

export function Caption({ className, ...props }: React.ComponentProps<'p'>) {
	return <p className={cn('text-sm text-subtle', className)} {...props} />
}
