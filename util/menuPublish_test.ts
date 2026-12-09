// menuPublish_test - pure publication decision tests
import { strictEqual } from 'node:assert/strict'
import { decideMenuPublication } from '@util/menuPublish.ts'
import type { ParsedMenuResult } from '@util/menuParser.ts'

const today = '2026-12-09'
const yesterday = '2026-12-08'

function emptyMenu(): ParsedMenuResult {
	return { hasMenu: false, rawFullText: '' }
}

function publishedMenu(): ParsedMenuResult {
	return { hasMenu: true, lunch: { mainDish: 'feijoada', rawBlock: '' }, rawFullText: '' }
}

Deno.test('menuPublish: same-day no-menu -> published sends', () => {
	const prev = { date: today, menu: emptyMenu() }
	const decision = decideMenuPublication(prev, publishedMenu(), today)
	strictEqual(decision.shouldSend, true)
})

Deno.test('menuPublish: same-day real change sends', () => {
	const prev = { date: today, menu: publishedMenu() }
	const next = { hasMenu: true, lunch: { mainDish: 'frango', rawBlock: '' }, rawFullText: '' }
	const decision = decideMenuPublication(prev, next as ParsedMenuResult, today)
	strictEqual(decision.shouldSend, true)
})

Deno.test('menuPublish: identical signature does not send', () => {
	const prev = { date: today, menu: publishedMenu() }
	const decision = decideMenuPublication(prev, publishedMenu(), today)
	strictEqual(decision.shouldSend, false)
})

Deno.test('menuPublish: previous-day cache + published sends', () => {
	const prev = { date: yesterday, menu: emptyMenu() }
	const decision = decideMenuPublication(prev, publishedMenu(), today)
	strictEqual(decision.shouldSend, true)
})

Deno.test('menuPublish: previous-day cache + still no menu does not send', () => {
	const prev = { date: yesterday, menu: emptyMenu() }
	const decision = decideMenuPublication(prev, emptyMenu(), today)
	strictEqual(decision.shouldSend, false)
})
