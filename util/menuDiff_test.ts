// menuDiff_test - tests for structured menu diff and signature
import { type ParsedMenuResult } from '@util/menuParser.ts'
import { diffMenus, formatMenuChanges, menuSignature } from '@util/menuDiff.ts'
import { deepEqual, ok, strictEqual } from 'node:assert/strict'

function menuWithLunch(mainDish?: string, optionDish?: string): ParsedMenuResult {
	return { hasMenu: true, lunch: { mainDish, optionDish, rawBlock: '' }, rawFullText: '' }
}

function menuWithBreakfast(breakfast: ParsedMenuResult['breakfast']): ParsedMenuResult {
	return { hasMenu: true, breakfast, rawFullText: '' }
}

Deno.test('menuDiff: reports no changes for identical menus', () => {
	deepEqual(diffMenus(menuWithLunch('feijoada', 'quibe'), menuWithLunch('feijoada', 'quibe')), [])
})

Deno.test('menuDiff: compares lunch main dish case-insensitively after trimming', () => {
	deepEqual(diffMenus(menuWithLunch('Feijoada '), menuWithLunch('feijoada')), [])
})

Deno.test('menuDiff: reports a changed main dish', () => {
	deepEqual(diffMenus(menuWithLunch('feijoada'), menuWithLunch('frango')), [
		{ meal: 'lunch', field: 'mainDish', from: 'feijoada', to: 'frango' },
	])
})

Deno.test('menuDiff: renders an added field from an empty previous side', () => {
	deepEqual(diffMenus(null, menuWithLunch('feijoada')), [
		{ meal: 'lunch', field: 'mainDish', from: '', to: 'feijoada' },
	])
})

Deno.test('menuDiff: renders a removed field to an empty next side', () => {
	deepEqual(diffMenus(menuWithLunch('feijoada'), null), [
		{ meal: 'lunch', field: 'mainDish', from: 'feijoada', to: '' },
	])
})

Deno.test('menuDiff: compares breakfast items', () => {
	deepEqual(
		diffMenus(
			{
				hasMenu: true,
				breakfast: {
					items: ['*Fruta:* Banana'],
					bread: '',
					milk: '',
					coffee: '',
					fruit: '',
					juice: '',
					rawBlock: '',
				},
				rawFullText: '',
			},
			{
				hasMenu: true,
				breakfast: {
					items: ['Banana'],
					bread: '',
					milk: '',
					coffee: '',
					fruit: '',
					juice: '',
					rawBlock: '',
				},
				rawFullText: '',
			},
		),
		[{ meal: 'breakfast', field: 'items', from: '*Fruta:* Banana', to: 'Banana' }],
	)
})

Deno.test('menuDiff: diffs breakfast bread, milk, coffee, fruit and juice', () => {
	const prev = menuWithBreakfast({
		items: [],
		bread: 'Pão com manteiga',
		milk: 'integral',
		coffee: 'cafe',
		fruit: 'Banana',
		juice: 'laranja',
		rawBlock: '',
	})
	const next = menuWithBreakfast({
		items: [],
		bread: 'Pão integral',
		milk: '',
		coffee: 'cafeína',
		fruit: 'Banana',
		juice: 'acerola',
		rawBlock: '',
	})

	deepEqual(diffMenus(prev, next), [
		{ meal: 'breakfast', field: 'bread', from: 'Pão com manteiga', to: 'Pão integral' },
		{ meal: 'breakfast', field: 'milk', from: 'integral', to: '' },
		{ meal: 'breakfast', field: 'coffee', from: 'cafe', to: 'cafeína' },
		{ meal: 'breakfast', field: 'juice', from: 'laranja', to: 'acerola' },
	])
})

Deno.test('menuDiff: reports dinner side dish, salads and juice changes', () => {
	deepEqual(
		diffMenus(
			{
				hasMenu: true,
				dinner: {
					mainDish: 'frango',
					sideDish: 'arroz',
					salads: 'alface',
					dessert: 'melancia',
					juice: 'laranja',
					rawBlock: '',
				},
				rawFullText: '',
			},
			{
				hasMenu: true,
				dinner: {
					mainDish: 'frango',
					sideDish: 'feijoada',
					salads: 'alface e tomate',
					dessert: 'melancia',
					juice: 'acerola',
					rawBlock: '',
				},
				rawFullText: '',
			},
		),
		[
			{ meal: 'dinner', field: 'sideDish', from: 'arroz', to: 'feijoada' },
			{ meal: 'dinner', field: 'salads', from: 'alface', to: 'alface e tomate' },
			{ meal: 'dinner', field: 'juice', from: 'laranja', to: 'acerola' },
		],
	)
})

Deno.test('menuDiff: preserves original casing in changes while comparing trimmed and case-insensitively', () => {
	deepEqual(diffMenus(menuWithLunch('Feijoada'), menuWithLunch('Frango')), [
		{ meal: 'lunch', field: 'mainDish', from: 'Feijoada', to: 'Frango' },
	])
	deepEqual(diffMenus(menuWithLunch('Feijoada '), menuWithLunch('FEIJOADA')), [])
})

Deno.test('menuDiff: reports the cardápio state change when availability differs', () => {
	deepEqual(
		diffMenus(
			{ hasMenu: true, lunch: { mainDish: 'feijoada', rawBlock: '' }, rawFullText: '' },
			{ hasMenu: false, lunch: { mainDish: 'feijoada', rawBlock: '' }, rawFullText: '' },
		),
		[{ meal: 'RU', field: 'cardápio', from: 'publicado', to: 'indisponível' }],
	)
})

Deno.test('menuDiff: builds a stable normalized signature', () => {
	const a = menuWithLunch('Feijoada')
	const b = menuWithLunch('feijoada')
	ok(menuSignature(a) === menuSignature(b))

	strictEqual(menuSignature(null), menuSignature({ hasMenu: false, rawFullText: '' }))
	strictEqual(menuSignature(menuWithLunch('feijoada')), menuSignature(menuWithLunch('feijoada')))
	ok(menuSignature(menuWithLunch('feijoada')) !== menuSignature(menuWithLunch('frango')))
})

Deno.test('menuDiff: signature covers the breakfast fields diffed by diffMenus', () => {
	const a = menuWithBreakfast({ items: [], bread: 'Pão', rawBlock: '' })
	const b = menuWithBreakfast({ items: [], bread: 'pão', rawBlock: '' })
	ok(menuSignature(a) === menuSignature(b))
	const c = menuWithBreakfast({ items: [], bread: 'pão integral', rawBlock: '' })
	ok(menuSignature(a) !== menuSignature(c))
})

Deno.test('menuDiff: formats changes with plus and minus markers', () => {
	strictEqual(formatMenuChanges([]), '')
	strictEqual(
		formatMenuChanges([{ meal: 'lunch', field: 'mainDish', from: '', to: 'frango' }]),
		'• Almoço - prato principal: + frango',
	)
	strictEqual(
		formatMenuChanges([{ meal: 'lunch', field: 'dessert', from: 'melancia', to: '' }]),
		'• Almoço - sobremesa: - melancia',
	)
	strictEqual(
		formatMenuChanges([{ meal: 'lunch', field: 'mainDish', from: 'feijoada', to: 'frango' }]),
		'• Almoço - prato principal: de feijoada para frango',
	)
})

Deno.test('menuDiff: suppresses breakfast items line when a breakfast field changes', () => {
	const prev = {
		hasMenu: true,
		breakfast: {
			items: ['Banana'],
			bread: 'Pão',
			milk: '',
			coffee: '',
			fruit: '',
			juice: '',
			rawBlock: '',
		},
		rawFullText: '',
	}
	const next = {
		hasMenu: true,
		breakfast: {
			items: ['Maçã'],
			bread: 'Pão integral',
			milk: '',
			coffee: '',
			fruit: '',
			juice: '',
			rawBlock: '',
		},
		rawFullText: '',
	}
	deepEqual(diffMenus(prev as any, next as any), [
		{ meal: 'breakfast', field: 'bread', from: 'Pão', to: 'Pão integral' },
	])
})
