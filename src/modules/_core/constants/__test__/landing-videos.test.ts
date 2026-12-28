import { globSync } from "node:fs"
import { basename, posix } from "node:path"
import sharp from "sharp"
import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { LANDING_VIDEOS } from "~/src/modules/_core/constants/landing-videos"
import type { LandingVideos } from "~/src/modules/_core/types/landing-videos"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"

const RESPONSIVE_POSTER_PATTERN = /-(?<width>\d+)\.(?:avif|webp)$/u
const PLAYED_ON_REQUEST: LandingVideos["id"] = "course-tour"
const LOOP_FORMATS = ["webm", "webp"]
const ON_REQUEST_FORMATS = ["webm", "mp4", "webp", "avif"]
const POSTER_FORMATS = new Set<string>(Object.values(LANDING_VIDEOS.POSTER_FORMAT))

const VIDEO_IDS = Object.keys(LANDING_VIDEOS.SIZES).filter((id): id is LandingVideos["id"] => id in LANDING_VIDEOS.SIZES)

const LOCALIZED_VIDEOS = I18N.SUPPORTED_LOCALES.flatMap((locale) => VIDEO_IDS.map((id) => ({ id, locale })))

const RESPONSIVE_POSTERS = globSync(`${LANDING_VIDEOS.DIRECTORY}/*/*.{avif,webp}`).filter((path) => RESPONSIVE_POSTER_PATTERN.test(path))

const filesOf = (id: LandingVideos["id"]): string[] => {
  const formats = id === PLAYED_ON_REQUEST ? ON_REQUEST_FORMATS : LOOP_FORMATS
  const posters = formats.filter((format) => POSTER_FORMATS.has(format))

  return [
    ...formats.map((format) => `${id}.${format}`),
    ...posters.flatMap((format) => LANDING_VIDEOS.POSTER_WIDTHS[id].map((width) => `${id}-${width}.${format}`)),
  ]
}

const imageSize = async (path: string): Promise<{ height: number | undefined; width: number | undefined }> => {
  const { height, width } = await sharp(path).metadata()

  return { height, width }
}

describe("the landing videos", () => {
  it("ships every video with its posters in every locale, and no other file", () => {
    const expected = LOCALIZED_VIDEOS.flatMap(({ id, locale }) =>
      filesOf(id).map((file) => posix.join(LANDING_VIDEOS.DIRECTORY, locale, file)),
    )

    expect(globSync(`${LANDING_VIDEOS.DIRECTORY}/**/*.*`).toSorted(codeUnitOrder)).toStrictEqual(expected.toSorted(codeUnitOrder))
  })

  it.each(LOCALIZED_VIDEOS)("keeps the $locale $id poster at the size of its composition", async ({ id, locale }) => {
    await expect(imageSize(posix.join(LANDING_VIDEOS.DIRECTORY, locale, `${id}.webp`))).resolves.toStrictEqual(LANDING_VIDEOS.SIZES[id])
  })

  it.each(RESPONSIVE_POSTERS)("renders the responsive poster %s at the width its name and srcset declare", async (path) => {
    const declared = RESPONSIVE_POSTER_PATTERN.exec(basename(path))?.groups?.["width"]
    const { width } = await imageSize(path)

    expect(width).toBe(Number(declared))
  })
})
