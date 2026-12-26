import { readFile } from "node:fs/promises"
import { join } from "node:path"
import * as zod from "zod"

import {
  CODE_POINTS,
  CODE_POINT_WILDCARD,
  FONT_FACE,
  FONT_FACE_FAMILY,
  FONT_FACE_SOURCE,
  FONT_FACE_UNICODE_RANGE,
  FONT_FAMILY,
  FONT_SOURCES,
  HEXADECIMAL,
  HIGHEST_HEX_DIGIT,
  LOWEST_HEX_DIGIT,
  RANGE_LIST_SEPARATOR,
} from "~/src/integrations/takumi/takumi.constants"

import { APP_NAME } from "~/src/presentation/branding"

const fontFaceBlockSchema = zod.object({ body: zod.string() })
const codePointsSchema = zod.object({ first: zod.string(), last: zod.string().optional() })

const registeredFamily = (family: string): string => `${APP_NAME} ${family}`

const familyStack = (...families: readonly string[]): string => families.map((family) => `"${registeredFamily(family)}"`).join(", ")

export const SOCIAL_CARD_FONT_VARIABLES = {
  selector: ":root",
  style: {
    "--font-geist-mono": familyStack(FONT_FAMILY.MONO, FONT_FAMILY.JAPANESE),
    "--font-geist-sans": familyStack(FONT_FAMILY.SANS, FONT_FAMILY.JAPANESE),
  },
} as const

const codePoint = ({ digits, wildcard }: { readonly digits: string; readonly wildcard: string }): number =>
  Number.parseInt(digits.replaceAll(CODE_POINT_WILDCARD, wildcard), HEXADECIMAL)

const toRange = (range: string): [number, number] => {
  const { first, last } = codePointsSchema.parse(CODE_POINTS.exec(range.trim())?.groups)

  return [codePoint({ digits: first, wildcard: LOWEST_HEX_DIGIT }), codePoint({ digits: last ?? first, wildcard: HIGHEST_HEX_DIGIT })]
}

export const parseUnicodeRange = (ranges: string): [number, number][] => ranges.split(RANGE_LIST_SEPARATOR).map((range) => toRange(range))

const fontFaceSchema = zod.object({
  family: zod.string(),
  unicodeRange: zod.string().transform(parseUnicodeRange).exactOptional(),
  url: zod.string(),
})

interface FontFace {
  readonly data: () => Promise<Buffer>
  readonly name: string
  readonly unicodeRange?: [number, number][]
}

const readFontFace = ({ body, directory }: { readonly body: string; readonly directory: string }): FontFace => {
  const { family, url, ...face } = fontFaceSchema.parse({
    ...FONT_FACE_FAMILY.exec(body)?.groups,
    ...FONT_FACE_SOURCE.exec(body)?.groups,
    ...FONT_FACE_UNICODE_RANGE.exec(body)?.groups,
  })

  return { ...face, data: () => readFile(join(directory, url)), name: registeredFamily(family) }
}

export const readFontFaces = ({ directory, stylesheet }: { readonly directory: string; readonly stylesheet: string }): FontFace[] =>
  Array.from(stylesheet.matchAll(FONT_FACE), ({ groups }) => fontFaceBlockSchema.parse(groups).body)
    .filter((body) => FONT_FACE_SOURCE.test(body))
    .map((body) => readFontFace({ body, directory }))

export const loadFontFaces = async (): Promise<FontFace[]> => {
  const faces = await Promise.all(
    FONT_SOURCES.map(async ({ directory, stylesheet }) => readFontFaces({ directory, stylesheet: await readFile(stylesheet, "utf8") })),
  )

  return faces.flat()
}
