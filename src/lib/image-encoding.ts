const CANVAS_CONTEXT = "2d"
const CENTERED = 2

interface ImageSize {
  readonly height: number
  readonly width: number
}

interface EncodeRequest<Size extends ImageSize> {
  readonly file: Blob
  readonly fallbackType: string
  readonly preferredType: string
  readonly quality: number
  readonly sizes: readonly Size[]
}

const encode = async ({
  bitmap,
  request,
}: {
  readonly bitmap: ImageBitmap
  readonly request: Omit<EncodeRequest<ImageSize>, "file" | "sizes"> & ImageSize
}): Promise<Blob> => {
  const { fallbackType, height, preferredType, quality, width } = request
  const canvas = new OffscreenCanvas(width, height)

  const context = canvas.getContext(CANVAS_CONTEXT)
  if (context === null) {
    throw new Error("This browser cannot draw images.")
  }

  const scale = Math.max(width / bitmap.width, height / bitmap.height)
  const drawnWidth = bitmap.width * scale
  const drawnHeight = bitmap.height * scale
  context.imageSmoothingQuality = "high"
  context.drawImage(bitmap, (width - drawnWidth) / CENTERED, (height - drawnHeight) / CENTERED, drawnWidth, drawnHeight)

  const preferred = await canvas.convertToBlob({ quality, type: preferredType })
  if (preferred.type === preferredType) {
    return preferred
  }

  return canvas.convertToBlob({ quality, type: fallbackType })
}

export const encodeImages = async <Size extends ImageSize>({ file, sizes, ...options }: EncodeRequest<Size>) => {
  const bitmap = await createImageBitmap(file)

  try {
    return await Promise.all(sizes.map(async (size) => ({ ...size, image: await encode({ bitmap, request: { ...options, ...size } }) })))
  } finally {
    bitmap.close()
  }
}

interface ContainRequest extends Omit<EncodeRequest<ImageSize>, "sizes"> {
  readonly maxSide: number
}

const SMALLEST_SIDE = 1

const containedSize = ({
  imageSize: { height, width },
  maxSide,
}: {
  readonly imageSize: ImageSize
  readonly maxSide: number
}): ImageSize => {
  const scale = Math.min(1, maxSide / width, maxSide / height)

  return { height: Math.max(SMALLEST_SIDE, Math.round(height * scale)), width: Math.max(SMALLEST_SIDE, Math.round(width * scale)) }
}

export const encodeContainedImage = async ({ file, maxSide, ...options }: ContainRequest): Promise<Blob> => {
  const bitmap = await createImageBitmap(file)

  try {
    return await encode({ bitmap, request: { ...options, ...containedSize({ imageSize: bitmap, maxSide }) } })
  } finally {
    bitmap.close()
  }
}
