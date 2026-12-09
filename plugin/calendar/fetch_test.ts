// fetch_test - pure parser tests for calendar links
import { deepEqual, strictEqual } from 'node:assert/strict'
import { parseCalendarLinks } from './fetch.ts'

const html =
	`<p>- <a href="https://daocs.ufes.br/sites/daocs.ufes.br/files/field/anexo/resolucao_no_173.2026_-_calendario_academico_do_ano_de_2027_-_resolucao_completa_2.pdf#overlay-context=resolucoes-de-2026-cepe" target="_blank">2027 </a>- Cursos presenciais</p>
<p class="rteindent1"><a href="https://daocs.ufes.br/sites/daocs.ufes.br/files/field/anexo/emenda_2027.pdf">emenda 2027</a></p>
<p><a href="https://daocs.ufes.br/sites/daocs.ufes.br/files/field/anexo/resolucao_no_139.2025_-_calendario_academico_2026_revogada_pela_173_2026.pdf" target="_blank">- 2026</a> - Cursos presenciais</p>
<p class="rteindent1"><a href="https://daocs.ufes.br/sites/daocs.ufes.br/files/field/anexo/resolucao_no_171.2026_revogada.pdf">171/2026</a></p>
<p class="rteindent1"><a href="https://daocs.ufes.br/sites/daocs.ufes.br/files/field/anexo/resolucao_no_144.2026_revogada.pdf">144/2026</a></p>
<p>Anteriores:</p>`

Deno.test('fetch: 2027 base found and unrevoked', () => {
	const result = parseCalendarLinks(html, 2027)
	strictEqual(result.base !== null, true)
	strictEqual(result.base!.revoked, false)
	strictEqual(result.base!.url.includes('&') === false, true)
	strictEqual(result.resolutions.length, 1)
	strictEqual(result.resolutions[0].revoked, false)
})

Deno.test('fetch: 2027 does not steal 2026 amendments', () => {
	const result = parseCalendarLinks(html, 2027)
	deepEqual(result.resolutions.map((r) => r.url.includes('emenda_2027')), [true])
})

Deno.test('fetch: 2026 base flagged revoked and amendments revoked', () => {
	const result = parseCalendarLinks(html, 2026)
	strictEqual(result.base !== null, true)
	strictEqual(result.base!.revoked, true)
	strictEqual(result.resolutions.length, 2)
	strictEqual(result.resolutions.every((r) => r.revoked), true)
})

Deno.test('fetch: decodes html entities in href', () => {
	const h = `<p>- <a href="https://example.com/a&amp;b.pdf">2027 </a>- Cursos presenciais</p>`
	const result = parseCalendarLinks(h, 2027)
	strictEqual(result.base!.url, 'https://example.com/a&b.pdf')
})
