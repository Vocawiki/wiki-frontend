declare module 'https://cdn.jsdelivr.net/npm/darkreader@4.9.135/+esm' {
	export function enable(theme: object): void
	export function disable(): void
	export function setFetchMethod(method: (url: string) => Promise<Response>): void
}
