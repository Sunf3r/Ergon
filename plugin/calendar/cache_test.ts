// cache_test - pure merge helper tests
import { deepEqual, strictEqual } from 'node:assert/strict'
import { mergeCalendarYears } from './cache.ts'

Deno.test('mergeCalendarYears: 2026 tail from 2027, no overlap', () => {
	const parsed = {
		2027: {
			'24/11/2026': [{ periodo: 'G', grupo: '', responsavel: 'estudante', atividade: 'A' }],
			'15/01/2027': [{ periodo: 'G', grupo: '', responsavel: 'professor', atividade: 'B' }],
		},
	}
	const result = mergeCalendarYears(parsed, [2026, 2027])
	deepEqual(Object.keys(result[2026]), ['24/11/2026'])
	deepEqual(Object.keys(result[2027]), ['15/01/2027'])
	const a = new Set(Object.keys(result[2026]))
	const b = new Set(Object.keys(result[2027]))
	strictEqual([...a].some((k) => b.has(k)), false)
})
