import { readFile } from "node:fs/promises"
import { join } from "node:path"
import * as zod from "zod"

import { APP_NAME } from "~/src/presentation/branding"

const FONT_FACE = /@font-face\s*\{(?<body>[^}]*)\}/gu
const FAMILY = /font-family:\s*["']?(?<family>[^\s;"'](?:[^;"']*[^\s;"'])?)["']?\s*;/u
const SOURCE = /src:\s*url\(["']?(?<url>[^"')]+)["']?\)/u
const UNICODE_RANGE = /unicode-range:\s*(?<unicodeRange>[^;\s][^;]*);/u
const CODE_POINTS = /^U\+(?<first>[\da-f?]+)(?:-(?<last>[\da-f]+))?$/iu
const RANGE_LIST_SEPARATOR = ","
const WILDCARD = /\?/gu
const HEXADECIMAL = 16
const LOWEST_DIGIT = "0"
const HIGHEST_DIGIT = "F"

const JAPANESE_FONT_PACKAGE = "node_modules/@fontsource-variable/noto-sans-jp"

const FONT_SOURCES = [
  { directory: "public", stylesheet: "src/presentation/styles/fonts.css" },
  { directory: JAPANESE_FONT_PACKAGE, stylesheet: `${JAPANESE_FONT_PACKAGE}/index.css` },
] as const

export const FONT_FAMILY = {
  JAPANESE: "Noto Sans JP Variable",
  MONO: "Geist Mono",
  SANS: "Geist",
} as const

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
  Number.parseInt(digits.replaceAll(WILDCARD, wildcard), HEXADECIMAL)

const toRange = (range: string): [number, number] => {
  const { first, last } = codePointsSchema.parse(CODE_POINTS.exec(range.trim())?.groups)

  return [codePoint({ digits: first, wildcard: LOWEST_DIGIT }), codePoint({ digits: last ?? first, wildcard: HIGHEST_DIGIT })]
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
    ...FAMILY.exec(body)?.groups,
    ...SOURCE.exec(body)?.groups,
    ...UNICODE_RANGE.exec(body)?.groups,
  })

  return { ...face, data: () => readFile(join(directory, url)), name: registeredFamily(family) }
}

export const readFontFaces = ({ directory, stylesheet }: { readonly directory: string; readonly stylesheet: string }): FontFace[] =>
  Array.from(stylesheet.matchAll(FONT_FACE), ({ groups }) => fontFaceBlockSchema.parse(groups).body)
    .filter((body) => SOURCE.test(body))
    .map((body) => readFontFace({ body, directory }))

export const loadFontFaces = async (): Promise<FontFace[]> => {
  const faces = await Promise.all(
    FONT_SOURCES.map(async ({ directory, stylesheet }) => readFontFaces({ directory, stylesheet: await readFile(stylesheet, "utf8") })),
  )

  return faces.flat()
}
