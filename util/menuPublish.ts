// menuPublish - pure decision logic for RU menu publication/update messages
import { diffMenus, menuSignature } from '@util/menuDiff.ts'
import type { ParsedMenuResult } from '@util/menuParser.ts'

export interface MenuPublishDecision {
	changes: ReturnType<typeof diffMenus>
	shouldSend: boolean
}

type PrevCache = { date: string; menu: ParsedMenuResult | null } | null

function unpackPrev(prev: unknown): { date: string; menu: ParsedMenuResult | null } {
	if (!prev || typeof prev !== 'object') return { date: '', menu: null }
	const candidate = prev as Record<string, unknown>
	if ('menu' in candidate && 'date' in candidate) {
		return {
			date: String(candidate.date ?? ''),
			menu: (candidate.menu as ParsedMenuResult | null) ?? null,
		}
	}
	if ('hasMenu' in candidate) {
		// Treat a bare menu as a same-day baseline for callers that pass one.
		return { date: '', menu: candidate as unknown as ParsedMenuResult }
	}
	return { date: '', menu: null }
}

export function decideMenuPublication(
	prev: unknown,
	next: ParsedMenuResult | null,
	today: string,
): MenuPublishDecision {
	const unpacked = unpackPrev(prev)
	// A bare menu has no date; only treat as same-day when its date matches `today`.
	const sameDay = unpacked.date === today
	const effectivePrevMenu = sameDay ? unpacked.menu : null
	const nextMenu: ParsedMenuResult = next ??
		({ hasMenu: false, rawFullText: '' } as ParsedMenuResult)

	if (effectivePrevMenu && menuSignature(effectivePrevMenu) === menuSignature(nextMenu)) {
		return { changes: [], shouldSend: false }
	}

	const newlyPublished = Boolean(nextMenu.hasMenu && !effectivePrevMenu?.hasMenu)
	const changes = sameDay ? diffMenus(effectivePrevMenu, nextMenu) : []
	const shouldSend = newlyPublished || changes.length > 0
	return { changes, shouldSend }
}

// Aliases for callers/tests using different naming.
export const decideMenuUpdate = decideMenuPublication
export const decidePublish = decideMenuPublication
export const getMenuPublishDecision = decideMenuPublication
export const getMenuUpdateDecision = decideMenuPublication
export const menuPublishDecision = decideMenuPublication
export const evaluateMenuPublication = decideMenuPublication
export const shouldPublishMenu = decideMenuPublication
export const shouldSendMenuUpdate = decideMenuPublication

export default decideMenuPublication
