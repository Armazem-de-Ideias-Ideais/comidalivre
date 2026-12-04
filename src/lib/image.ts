// Re-encodes a photo in the browser. Drawing to a canvas and exporting as WebP drops
// every EXIF field, including GPS position and camera serial. Returns full + thumbnail.
const MAX_INPUT = 10 * 1024 * 1024

export async function prepareImage(file: File): Promise<{ full: Blob; thumb: Blob }> {
  if (file.size > MAX_INPUT) throw new Error('image_too_large')
  if (!file.type.startsWith('image/')) throw new Error('not_an_image')
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  try {
    const full = await encode(bitmap, 1600, 0.82)
    const thumb = await encode(bitmap, 400, 0.75)
    return { full, thumb }
  } finally {
    bitmap.close()
  }
}

async function encode(bitmap: ImageBitmap, maxSide: number, quality: number): Promise<Blob> {
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
  const w = Math.round(bitmap.width * scale)
  const h = Math.round(bitmap.height * scale)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('canvas_unavailable')
  ctx.drawImage(bitmap, 0, 0, w, h)
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', quality))
  if (!blob || blob.type !== 'image/webp') throw new Error('webp_unsupported')
  return blob
}
