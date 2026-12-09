// Static sticker size-cap tests.
// A fixed noisy 512x512 input must shrink within budget via the
// descending quality ladder, and default calls must return valid WebP.
import { processImage } from '@plugin/sticker/image.ts'
import { ok, strictEqual } from 'node:assert/strict'
import sharp from 'sharp'

const SIZE = 512
const TIGHT_BUDGET = 120_000

/** Deterministic noisy input (seeded LCG, no randomness, no network). */
function noisyPng(): Promise<Buffer> {
	const raw = Buffer.alloc(SIZE * SIZE * 3)
	let seed = 123456789
	for (let i = 0; i < raw.length; i++) {
		seed = (seed * 1103515245 + 12345) & 0x7fffffff
		raw[i] = seed % 256
	}
	return sharp(raw, { raw: { width: SIZE, height: SIZE, channels: 3 } })
		.png()
		.toBuffer()
}

/** Minimal WebP magic check: RIFF....WEBP. */
function isWebP(buf: Buffer): boolean {
	return buf.length > 12 &&
		buf.subarray(0, 4).toString() === 'RIFF' &&
		buf.subarray(8, 12).toString() === 'WEBP'
}

Deno.test('image: default quality returns valid WebP bytes', async () => {
	const out = await processImage(await noisyPng(), 'crop', 80)
	ok(out.length > 0, 'empty output')
	strictEqual(buf4(out, 0), 'RIFF')
	strictEqual(buf4(out, 8), 'WEBP')
})

Deno.test('image: tight maxSize ends within budget and stays valid', async () => {
	const out = await processImage(await noisyPng(), 'crop', 80, TIGHT_BUDGET)
	ok(out.length > 0, 'empty output')
	ok(out.length <= TIGHT_BUDGET, 'over budget: ' + out.length)
	ok(isWebP(out), 'not a WebP file')
})

function buf4(buf: Buffer, offset: number): string {
	return buf.subarray(offset, offset + 4).toString()
}
