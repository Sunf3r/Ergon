// menuDates - date helpers for RU menu URLs and weekly ranges
// - pure helpers; the restaurant host lives only in the scraper
const pad2 = (value: number): string => String(value).padStart(2, '0')

function isoDate(date: Date): string {
	return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

const DEFAULT_MENU_BASE = 'https://restaurante.saomateus.ufes.br/cardapio'

export function menuUrlFor(date: Date, base: string = DEFAULT_MENU_BASE): string {
	const trimmed = base.replace(/\/+$/, '')
	return `${trimmed}/${isoDate(date)}`
}

export function menuRssUrlFor(date: Date, base: string = DEFAULT_MENU_BASE): string {
	const trimmed = base.replace(/\/+$/, '')
	return `${trimmed}/rss/${isoDate(date)}`
}

export function nextWeekdays(from: Date, count: number): Date[] {
	const result: Date[] = []
	const cursor = new Date(from.getFullYear(), from.getMonth(), from.getDate())
	while (result.length < count) {
		const day = cursor.getDay()
		if (day >= 1 && day <= 5) {
			result.push(new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate()))
		}
		cursor.setDate(cursor.getDate() + 1)
	}
	return result
}

export function calendarYearsForWindow(now: Date, days: number): number[] {
	const years = new Set<number>()
	years.add(now.getFullYear())
	const end = new Date(now)
	end.setDate(end.getDate() + days)
	if (end.getFullYear() !== now.getFullYear()) years.add(end.getFullYear())
	if (now.getMonth() === 11) years.add(now.getFullYear() + 1)
	return [...years].sort((a, b) => a - b)
}
