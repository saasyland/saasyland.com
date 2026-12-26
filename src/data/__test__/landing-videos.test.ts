import { globSync } from "node:fs"
import { basename, posix } from "node:path"
import sharp from "sharp"
import { expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { LANDING_VIDEO_DIRECTORY, LANDING_VIDEO_POSTER_WIDTHS, LANDING_VIDEO_SIZES, type LandingVideoId } from "~/src/data/landing-videos"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"

const RESPONSIVE_POSTER_PATTERN = /-(?<width>\d+)\.(?:avif|webp)$/u
const PLAYED_ON_REQUEST: LandingVideoId = "course-tour"
const LOOP_FORMATS = ["webm", "webp"]
const ON_REQUEST_FORMATS = ["webm", "mp4", "webp", "avif"]
const POSTER_FORMATS = new Set(["avif", "webp"])

const VIDEO_IDS = Object.keys(LANDING_VIDEO_SIZES).filter((id): id is LandingVideoId => id in LANDING_VIDEO_SIZES)

const LOCALIZED_VIDEOS = I18N.SUPPORTED_LOCALES.flatMap((locale) => VIDEO_IDS.map((id) => ({ id, locale })))

const RESPONSIVE_POSTERS = globSync(`${LANDING_VIDEO_DIRECTORY}/*/*.{avif,webp}`).filter((path) => RESPONSIVE_POSTER_PATTERN.test(path))

const filesOf = (id: LandingVideoId): string[] => {
  const formats = id === PLAYED_ON_REQUEST ? ON_REQUEST_FORMATS : LOOP_FORMATS
  const posters = formats.filter((format) => POSTER_FORMATS.has(format))

  return [
    ...formats.map((format) => `${id}.${format}`),
    ...posters.flatMap((format) => LANDING_VIDEO_POSTER_WIDTHS[id].map((width) => `${id}-${width}.${format}`)),
  ]
}

const imageSize = async (path: string): Promise<{ height: number | undefined; width: number | undefined }> => {
  const { height, width } = await sharp(path).metadata()

  return { height, width }
}

it("ships every video with its posters in every locale, and no other file", () => {
  const expected = LOCALIZED_VIDEOS.flatMap(({ id, locale }) =>
    filesOf(id).map((file) => posix.join(LANDING_VIDEO_DIRECTORY, locale, file)),
  )

  expect(globSync(`${LANDING_VIDEO_DIRECTORY}/**/*.*`).toSorted(codeUnitOrder)).toStrictEqual(expected.toSorted(codeUnitOrder))
})

it.each(LOCALIZED_VIDEOS)("keeps the $locale $id poster at the size of its composition", async ({ id, locale }) => {
  await expect(imageSize(posix.join(LANDING_VIDEO_DIRECTORY, locale, `${id}.webp`))).resolves.toStrictEqual(LANDING_VIDEO_SIZES[id])
})

it.each(RESPONSIVE_POSTERS)("renders the responsive poster %s at the width its name and srcset declare", async (path) => {
  const declared = RESPONSIVE_POSTER_PATTERN.exec(basename(path))?.groups?.["width"]
  const { width } = await imageSize(path)

  expect(width).toBe(Number(declared))
})
