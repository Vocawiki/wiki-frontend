export function applySongcardGrid(): void {
	mw.hook('wikipage.content').add(init)
	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', init, { once: true })
	} else {
		init()
	}
}

let observer: ResizeObserver | undefined

function init() {
	wrapAll()
	watchGrids()
}

function wrapAll() {
	const parents = new Set<HTMLElement>()
	$('.songcard').each((_, ele) => {
		const parent = ele.parentElement
		if (!parent || $(parent).is('.songcard-grid') || parents.has(parent)) {
			return
		}
		parents.add(parent)
		wrapParent(parent)
	})
}

function wrapParent(parent: HTMLElement) {
	let run: Element[] = []

	const flush = () => {
		const [first] = run
		if (first) {
			const wrapper = document.createElement('div')
			wrapper.className = 'songcard-grid songcard-grid-auto'
			first.before(wrapper)
			wrapper.append(...run)
		}
		run = []
	}

	$(parent)
		.children()
		.each((_, ele) => {
			const $ele = $(ele)
			if ($ele.is('.songcard')) {
				run.push(ele)
			} else if (!$ele.is('link, style, br, p.mw-empty-elt')) {
				flush()
			}
		})
	flush()
}

function watchGrids() {
	$('.songcard-grid').each((_, ele) => {
		updateSingleClass(ele)
	})
	if (typeof ResizeObserver === 'undefined') {
		return
	}
	observer ??= new ResizeObserver((entries) => {
		entries.forEach((entry) => updateSingleClass(entry.target))
	})
	const gridObserver = observer
	$('.songcard-grid').each((_, ele) => {
		gridObserver.observe(ele)
	})
}

function updateSingleClass(ele: Element) {
	const $grid = $(ele)
	const grid = ele as HTMLElement
	const minColumn =
		Number.parseFloat(getComputedStyle(grid).getPropertyValue('--songcard-min-column')) || 230
	const gap = Number.parseFloat($grid.css('column-gap')) || 0
	$grid.toggleClass('songcard-grid-single', grid.clientWidth < minColumn * 2 + gap)
}
