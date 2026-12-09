// fetch - calendar link scraping and pdf download

export interface CalendarLink {
	url: string
	revoked: boolean
}

export interface ParsedCalendarLinks {
	base: CalendarLink | null
	resolutions: CalendarLink[]
}

function decodeHtmlEntities(value: string): string {
	return value
		.replace(/&amp;/g, '&')
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/&quot;/g, '"')
		.replace(/&#39;/g, "'")
}

function isRevoked(url: string, text: string): boolean {
	return /revogad/i.test(url) || /revogad/i.test(text)
}

export function parseCalendarLinks(html: string, year: number): ParsedCalendarLinks {
	const baseRegex = new RegExp(
		`<a\\b[^>]*href="([^"]+)"[^>]*>([^<]*${year}[^<]*)</a>\\s*-\\s*Cursos presenciais`,
		'i',
	)
	const baseMatch = html.match(baseRegex)

	let base: CalendarLink | null = null
	const resolutions: CalendarLink[] = []

	if (baseMatch) {
		const rawUrl = baseMatch[1]
		const anchorText = baseMatch[2]
		let url = decodeHtmlEntities(rawUrl)
		if (url.startsWith('/')) url = 'https://prograd.ufes.br' + url
		base = { url, revoked: isRevoked(url, anchorText) }

		const htmlAfter = html.slice(baseMatch.index! + baseMatch[0].length)
		const paragraphs = htmlAfter.split('</p>')
		for (const p of paragraphs) {
			if (p.includes('rteindent1') && p.includes('href="')) {
				const linkMatch = p.match(/<a[^>]*href="([^"]+)"/i)
				if (linkMatch) {
					let link = decodeHtmlEntities(linkMatch[1])
					const anchorMatch = p.match(/<a[^>]*>([\s\S]*?)<\/a>/i)
					const text = anchorMatch ? anchorMatch[1] : ''
					if (link.toLowerCase().includes('.pdf')) {
						if (link.startsWith('/')) link = 'https://prograd.ufes.br' + link
						resolutions.push({ url: link, revoked: isRevoked(link, text) })
					}
				}
			} else if (p.trim().length > 0 && !p.includes('rteindent1') && !p.includes('<br')) {
				const textContent = p.replace(/<[^>]+>/g, '').trim()
				if (
					textContent.length > 5 || p.includes('<h') ||
					p.includes('Cursos EAD') || p.includes('Anteriores:')
				) {
					break
				}
			}
		}
		resolutions.reverse()
	}

	return { base, resolutions }
}

export async function fetchCalendarLinks(year: number): Promise<ParsedCalendarLinks> {
	const url = 'https://prograd.ufes.br/calendario'
	const res = await fetch(url, {
		signal: AbortSignal.timeout(25_000),
		headers: {
			'User-Agent':
				'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
			'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
		},
	})
	if (!res.ok) throw new Error(`Failed to fetch ${url}`)
	const html = await res.text()
	return parseCalendarLinks(html, year)
}

export async function downloadAndConvertPdf(url: string, destTxt: string): Promise<string> {
	const destPdf = destTxt.replace('.txt', '.pdf')

	let supportsRetryAllErrors = false
	try {
		const help = new Deno.Command('curl', { args: ['--help', 'all'] })
		const helpOut = await help.output()
		const helpText = new TextDecoder().decode(helpOut.stdout) +
			new TextDecoder().decode(helpOut.stderr)
		if (helpText.includes('--retry-all-errors')) supportsRetryAllErrors = true
	} catch {
		// ignore detection failures
	}

	const args = [
		'-f',
		'-sS',
		'-L',
		'--max-time',
		'60',
		'--retry',
		'3',
		'--retry-delay',
		'2',
		'-A',
		'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
	]
	if (supportsRetryAllErrors) args.push('--retry-all-errors')
	args.push(url, '-o', destPdf)

	const curl = new Deno.Command('curl', { args })
	const curlOut = await curl.output()
	if (!curlOut.success) {
		const err = new TextDecoder().decode(curlOut.stderr).trim()
		throw new Error(`curl failed for ${url} code ${curlOut.code}: ${err}`)
	}
	const pdf = new Deno.Command('pdftotext', { args: ['-layout', destPdf, destTxt] })
	const pdfOut = await pdf.output()
	if (!pdfOut.success) {
		const err = new TextDecoder().decode(pdfOut.stderr).trim()
		throw new Error(`pdftotext failed for ${url} code ${pdfOut.code}: ${err}`)
	}
	return await Deno.readTextFile(destTxt)
}
