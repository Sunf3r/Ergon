// cache - calendar cache update
import { downloadAndConvertPdf, fetchCalendarLinks } from './fetch.ts'
import { parseResolutionText } from './parseResolution.ts'
import { parseBaseCalendarText } from './parseBase.ts'
import type { CalendarEvent } from './types.ts'
import type { CalendarLink } from './fetch.ts'
import { calendarYearsForWindow } from '@util/menuDates.ts'

export function mergeCalendarYears(
	parsed: Record<number, Record<string, CalendarEvent[]>>,
	years: number[],
): Record<number, Record<string, CalendarEvent[]>> {
	const result: Record<number, Record<string, CalendarEvent[]>> = {}
	for (const y of years) {
		if (parsed[y]) result[y] = { ...parsed[y] }
	}

	const sortedYears = [...years].sort((a, b) => a - b)
	for (const y of sortedYears) {
		if (result[y] && Object.keys(result[y]).length > 0) continue

		const next = sortedYears.find((n) =>
			n > y && result[n] && Object.keys(result[n]).length > 0
		)
		if (next === undefined) continue

		const tail: Record<string, CalendarEvent[]> = {}
		for (const key of Object.keys(result[next])) {
			if (key.endsWith(`/${y}`)) tail[key] = result[next][key]
		}
		if (Object.keys(tail).length === 0) continue

		result[y] = tail
		for (const key of Object.keys(tail)) delete result[next][key]
	}

	return result
}

export async function updateCalendarCache(year?: number): Promise<Record<string, CalendarEvent[]>> {
	const now = new Date()
	const yearsToUpdate = year === undefined ? calendarYearsForWindow(now, 7) : [year]

	const parsed: Record<number, Record<string, CalendarEvent[]>> = {}
	const errors: unknown[] = []
	for (const y of yearsToUpdate) {
		try {
			const { base, resolutions } = await fetchCalendarLinks(y)
			if (!base || base.revoked) {
				print(
					'CALENDAR',
					`No usable base calendar for ${y} (missing or revoked); skipping`,
					undefined,
					'yellow',
				)
				continue
			}
			const usableResolutions = resolutions
				.filter((r: CalendarLink) => !r.revoked)
				.map((r: CalendarLink) => r.url)

			await Deno.mkdir('conf/gen/cache', { recursive: true })
			await Deno.mkdir('conf/gen/temp', { recursive: true })
			const baseTxtPath = `conf/gen/temp/cal_${y}.txt`
			const baseText = await downloadAndConvertPdf(base.url, baseTxtPath)
			const events = parseBaseCalendarText(baseText, y)
			for (let i = 0; i < usableResolutions.length; i++) {
				const resTxtPath = `conf/gen/temp/cal_${y}_res_${i}.txt`
				const resText = await downloadAndConvertPdf(usableResolutions[i], resTxtPath)
				parseResolutionText(resText, events, y)
			}
			parsed[y] = events
		} catch (e) {
			print('CALENDAR', `Failed to update calendar cache for ${y}`, e, 'red')
			errors.push(e)
		}
	}

	const mergedYears = mergeCalendarYears(parsed, yearsToUpdate)

	await Deno.mkdir('conf/gen/cache', { recursive: true })
	for (const y of yearsToUpdate) {
		const events = mergedYears[y]
		if (!events) continue
		await Deno.writeTextFile(
			`conf/gen/cache/calendar_${y}.json`,
			JSON.stringify(events, null, 2),
		)
	}

	const merged: Record<string, CalendarEvent[]> = {}
	for (const y of yearsToUpdate) {
		const events = mergedYears[y]
		if (!events) continue
		for (const key in events) {
			if (!merged[key]) merged[key] = []
			merged[key].push(...(events[key] || []))
		}
	}

	if (errors.length > 0) {
		throw errors.length === 1
			? errors[0]
			: new AggregateError(errors, 'calendar cache update failed')
	}

	return merged
}
