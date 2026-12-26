import { vi } from "vite-plus/test"

import { CONTENT_TYPE } from "~/src/modules/_core/constants/api"

interface Drawing {
  readonly args: readonly number[]
  readonly height: number
  readonly smoothing: string
  readonly width: number
}

interface CanvasOptions {
  readonly decodes?: boolean
  readonly decoding?: Promise<unknown>
  readonly draws?: boolean
  readonly encodes?: readonly string[]
}

export const stubImageEncoding = ({
  decodes = true,
  decoding = Promise.resolve(),
  draws = true,
  encodes = [CONTENT_TYPE.WEBP, CONTENT_TYPE.JPEG],
}: CanvasOptions = {}) => {
  const bitmap = { close: vi.fn<() => void>(), height: 1000, width: 2000 }
  const drawings: Drawing[] = []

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
          drawImage: (_: unknown, ...args: number[]) => {
            drawings.push({ args, height: this.height, smoothing: context.imageSmoothingQuality, width: this.width })
          },

          imageSmoothingQuality: "low",
        }

        return context
      }

      return null
    }

    public convertToBlob({ type }: { readonly type: string }) {
      return Promise.resolve(new Blob([String(this.width)], { type: encodes.includes(type) ? type : CONTENT_TYPE.PNG }))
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
