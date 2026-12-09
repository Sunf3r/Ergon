//
// Sticker engine - public facade.
//
// Single entry point for sticker creation:
// - Images  -> sharp on the main thread (fast, ~50ms)
// - Videos  -> worker thread pool running ffmpeg (non-blocking)
// - All outputs get EXIF metadata injected before being returned
//

export type { StickerFormat, StickerMetadata, StickerResult } from '@plugin/sticker/types.ts'
import type { StickerOptions, StickerResult } from '@plugin/sticker/types.ts'
import { processImage } from '@plugin/sticker/image.ts'
import { StickerPool } from '@plugin/sticker/pool.ts'
import { injectExif } from '@plugin/sticker/exif.ts'

const DEFAULT_MAX_SIZE = 1_000_000 // 1 MB - WhatsApp won't load larger stickers
const EXIF_HEADROOM = 4096 // bytes reserved for the EXIF pack/author blob
const POOL_SIZE = 2

const pool = new StickerPool(POOL_SIZE)

/**
 * Create one or more stickers from a media buffer.
 *
 * @example
 * const stickers = await createStickers({
 *   buffer: imageBuffer,
 *   isVideo: false,
 *   formats: ['full', 'crop'],
 *   metadata: { pack: 'My Pack', author: 'Bot' },
 * })
 * for (const s of stickers) await send({ sticker: s.buffer })
 */
export async function createStickers(opts: StickerOptions): Promise<StickerResult[]> {
	const {
		buffer,
		isVideo,
		formats,
		metadata,
		quality = 80,
		maxSize = DEFAULT_MAX_SIZE,
	} = opts

	const budget = maxSize - EXIF_HEADROOM

	let results: StickerResult[]

	if (isVideo) {
		// Video formats: only full/crop supported in ffmpeg pipeline
		// circle/rounded silently fall back to crop (no mask overlay in ffmpeg)
		const videoFormats = formats.map((f) =>
			f === 'circle' || f === 'rounded' ? 'crop' as const : f
		)
		// deduplicate (e.g. if user asked for crop + circle → two crops)
		const unique = [...new Set(videoFormats)]

		try {
			results = await pool.process({ buffer, formats: unique, maxSize: budget })
		} catch (err) {
			// ffmpeg cannot decode some video-typed payloads (animated WebP
			// and similar sticker-like bytes); sharp often still can.
			print(
				'STICKER',
				'ffmpeg failed, trying static fallback: ' + (err as Error).message,
				'red',
			)
			try {
				results = await Promise.all(
					unique.map(async (format) => ({
						format,
						buffer: await processImage(buffer, format, quality, budget),
					})),
				)
			} catch {
				throw err
			}
		}
	} else {
		// Images: process all formats in parallel on the main thread
		results = await Promise.all(
			formats.map(async (format) => ({
				format,
				buffer: await processImage(buffer, format, quality, budget),
			})),
		)
	}

	// Inject EXIF metadata (pack name, author) into every sticker
	const tagged = await Promise.all(
		results.map(async (r) => ({
			format: r.format,
			buffer: await injectExif(r.buffer, metadata),
		})),
	)

	// WhatsApp silently drops stickers over 1 MB - fail loudly instead.
	for (const r of tagged) {
		if (r.buffer.length > maxSize) throw new Error('sticker exceeds the 1 MB cap')
	}
	return tagged
}

/** Terminate worker threads. Call on process shutdown. */
export async function shutdownStickers(): Promise<void> {
	await pool.terminate()
}
