// parseBase_test - footnote marker stripping for base calendar activities
import { strictEqual } from 'node:assert/strict'
import { parseBaseCalendarText } from './parseBase.ts'

// Real excerpt layout from /tmp/opencode/cal2027.txt (DEZEMBRO/2026 block)
const fixture = [
	'DEZEMBRO/ 2026                 Dias Letivos:',
	'                               AÇÕES REFERENTES AO PERÍODO LETIVO 2026/2',
	'Grupo de atividades         Responsável          Data            Atividade',
	'                            Estudante            7 a 11/12       Avaliação Docente.*',
	'Período letivo e                                 14/12           Término do semestre letivo 2026/2.*',
	'                            PA**                 28/12           Processamento das Matrículas*',
	'                            Estudante            20/12           Feriado municipal',
].join('\n')

Deno.test('parseBase: strips trailing .* footnote marker', () => {
	const events = parseBaseCalendarText(fixture, 2027)
	strictEqual(events['07/12/2026'][0].atividade, 'Avaliação Docente')
})

Deno.test('parseBase: strips trailing .* but preserves 2026/2', () => {
	const events = parseBaseCalendarText(fixture, 2027)
	strictEqual(events['14/12/2026'][0].atividade, 'Término do semestre letivo 2026/2')
})

Deno.test('parseBase: strips trailing bare star marker', () => {
	const events = parseBaseCalendarText(fixture, 2027)
	strictEqual(events['28/12/2026'][0].atividade, 'Processamento das Matrículas')
})

Deno.test('parseBase: row without marker is unchanged', () => {
	const events = parseBaseCalendarText(fixture, 2027)
	strictEqual(events['20/12/2026'][0].atividade, 'Feriado municipal')
})
