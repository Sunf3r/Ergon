// menuDiff - structured RU menu change detection and signature
import { type MealDetails, type ParsedMenuResult } from '@util/menuParser.ts'

export interface MenuChange {
	meal: string
	field: string
	from: string
	to: string
}

const COMPARED_FIELDS = [
	'mainDish',
	'optionDish',
	'sideDish',
	'salads',
	'dessert',
	'juice',
] as const
type ComparedField = (typeof COMPARED_FIELDS)[number]

const BREAKFAST_FIELDS = ['bread', 'milk', 'coffee', 'fruit', 'juice'] as const

function normalize(value: string | undefined): string {
	return (value ?? '').trim().toLowerCase()
}

function normalizeItems(items: string[] | undefined): string[] {
	return (items ?? []).map((item) => item.trim().toLowerCase())
}

function sortedItems(items: string[]): string[] {
	return [...items].sort((a, b) => normalize(a).localeCompare(normalize(b)))
}

function sameItems(a: string[], b: string[]): boolean {
	if (a.length !== b.length) return false
	const sortedA = sortedItems(a)
	const sortedB = sortedItems(b)
	return sortedA.every((value, index) => value === sortedB[index])
}

function mealField(meal: MealDetails | undefined, field: ComparedField): string | undefined {
	switch (field) {
		case 'mainDish':
			return meal?.mainDish
		case 'optionDish':
			return meal?.optionDish
		case 'sideDish':
			return meal?.sideDish
		case 'salads':
			return meal?.salads
		case 'dessert':
			return meal?.dessert
		case 'juice':
			return meal?.juice
	}
}

function mealSignature(meal: MealDetails | undefined): Record<string, string> {
	const entry: Record<string, string> = {}
	for (const field of COMPARED_FIELDS) {
		entry[field] = normalize(mealField(meal, field))
	}
	return entry
}

export function diffMenus(
	prev: ParsedMenuResult | null,
	next: ParsedMenuResult | null,
): MenuChange[] {
	const changes: MenuChange[] = []

	if (prev && next && prev.hasMenu !== next.hasMenu) {
		changes.push({
			meal: 'RU',
			field: 'cardápio',
			from: prev.hasMenu ? 'publicado' : 'indisponível',
			to: next.hasMenu ? 'publicado' : 'indisponível',
		})
	}

	const prevBreakfast = prev?.breakfast
	const nextBreakfast = next?.breakfast
	const prevItems = prevBreakfast?.items
	const nextItems = nextBreakfast?.items
	const breakfastFieldChanged = BREAKFAST_FIELDS.some(
		(field) => normalize(prevBreakfast?.[field]) !== normalize(nextBreakfast?.[field]),
	)
	if (
		!breakfastFieldChanged && !sameItems(normalizeItems(prevItems), normalizeItems(nextItems))
	) {
		changes.push({
			meal: 'breakfast',
			field: 'items',
			from: sortedItems(prevItems ?? []).join(' | '),
			to: sortedItems(nextItems ?? []).join(' | '),
		})
	}
	for (const field of BREAKFAST_FIELDS) {
		const from = prevBreakfast?.[field]
		const to = nextBreakfast?.[field]
		if (normalize(from) === normalize(to)) continue
		changes.push({ meal: 'breakfast', field, from: from ?? '', to: to ?? '' })
	}

	for (const key of ['lunch', 'dinner'] as const) {
		const prevMeal = prev?.[key]
		const nextMeal = next?.[key]
		for (const field of COMPARED_FIELDS) {
			const from = mealField(prevMeal, field)
			const to = mealField(nextMeal, field)
			if (normalize(from) === normalize(to)) continue
			changes.push({ meal: key, field, from: from ?? '', to: to ?? '' })
		}
	}

	return changes
}

export function menuSignature(menu: ParsedMenuResult | null): string {
	const breakfast = menu?.breakfast
	return JSON.stringify({
		hasMenu: menu?.hasMenu ?? false,
		breakfast: {
			items: sortedItems(normalizeItems(breakfast?.items)),
			bread: normalize(breakfast?.bread),
			milk: normalize(breakfast?.milk),
			coffee: normalize(breakfast?.coffee),
			fruit: normalize(breakfast?.fruit),
			juice: normalize(breakfast?.juice),
		},
		lunch: mealSignature(menu?.lunch),
		dinner: mealSignature(menu?.dinner),
	})
}

const MEAL_LABELS: Record<string, string> = {
	breakfast: 'Café da manhã',
	lunch: 'Almoço',
	dinner: 'Jantar',
	RU: 'RU',
}

const FIELD_LABELS: Record<string, string> = {
	mainDish: 'prato principal',
	optionDish: 'opção',
	sideDish: 'guarnição',
	salads: 'saladas',
	dessert: 'sobremesa',
	juice: 'suco',
	items: 'itens',
	bread: 'pão',
	milk: 'leite',
	coffee: 'café',
	fruit: 'fruta',
	cardápio: 'cardápio',
}

export function formatMenuChanges(changes: MenuChange[]): string {
	if (changes.length === 0) return ''
	return changes
		.map((change) => {
			const mealLabel = MEAL_LABELS[change.meal] ?? change.meal
			const fieldLabel = FIELD_LABELS[change.field] ?? change.field
			const diff = change.from && change.to
				? `de ${change.from} para ${change.to}`
				: change.to
				? `+ ${change.to}`
				: `- ${change.from}`
			return `• ${mealLabel} - ${fieldLabel}: ${diff}`
		})
		.join('\n')
}
