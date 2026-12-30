import { vi } from "vite-plus/test"

import { HTTP } from "~/src/modules/_core/constants/http"

export const stubImageEncoding = ({
  decodes = true,
  decoding = Promise.resolve(),
  draws = true,
  encodes = [HTTP.CONTENT_TYPE.WEBP, HTTP.CONTENT_TYPE.JPEG],
}: {
  readonly decodes?: boolean
  readonly decoding?: Promise<void>
  readonly draws?: boolean
  readonly encodes?: readonly string[]
} = {}) => {
  const bitmap = { close: vi.fn<() => void>(), height: 1000, width: 2000 }
  const drawings: {
    readonly args: readonly number[]
    readonly height: number
    readonly smoothing: string
    readonly width: number
  }[] = []

  class Canvas {
    public readonly height: number
    public readonly width: number

    public constructor(width: number, height: number) {
      this.height = height
      this.width = width
    }

    public getContext() {
      if (draws) {
        const context: Pick<OffscreenCanvasRenderingContext2D, "drawImage" | "imageSmoothingQuality"> = {
          drawImage: (_: CanvasImageSource, ...args: number[]) => {
            drawings.push({ args, height: this.height, smoothing: context.imageSmoothingQuality, width: this.width })
          },

          imageSmoothingQuality: "low",
        }

        return context
      }

      return null
    }

    public convertToBlob({ type }: { readonly type: string }) {
      return Promise.resolve(new Blob([String(this.width)], { type: encodes.includes(type) ? type : HTTP.CONTENT_TYPE.PNG }))
    }
  }

  vi.stubGlobal("OffscreenCanvas", Canvas)
  vi.stubGlobal(
    "createImageBitmap",
    vi.fn<() => Promise<typeof bitmap>>(async () => {
      await decoding
      if (decodes) {
        return bitmap
      }

      throw new DOMException("The source image cannot be decoded.")
    }),
  )

  return { bitmap, drawings }
}
