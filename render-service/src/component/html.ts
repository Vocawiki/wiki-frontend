import { escapeHtml as _escapeHtml } from '@vocawiki/utils/html'

import type { TrustedHtmlString } from '~/types'

export const escapeHtml = _escapeHtml as (value: string) => TrustedHtmlString
