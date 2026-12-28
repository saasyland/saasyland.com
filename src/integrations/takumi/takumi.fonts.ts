import { readFile } from "node:fs/promises"
import { join } from "node:path"

import { TAKUMI } from "~/src/integrations/takumi/takumi.constants"
import { takumiZodSchemas } from "~/src/integrations/takumi/takumi.zod"

import { APP_NAME } from "~/src/presentation/branding"

const registeredFamily = (family: string): string => `${APP_NAME} ${family}`

const familyStack = (...families: readonly string[]): string => families.map((family) => `"${registeredFamily(family)}"`).join(", ")

export const SOCIAL_CARD_FONT_VARIABLES = {
  selector: ":root",
  style: {
    "--font-geist-mono": familyStack(TAKUMI.FONT_FAMILY.MONO, TAKUMI.FONT_FAMILY.JAPANESE),
    "--font-geist-sans": familyStack(TAKUMI.FONT_FAMILY.SANS, TAKUMI.FONT_FAMILY.JAPANESE),
  },
} as const

const codePoint = ({ digits, wildcard }: { readonly digits: string; readonly wildcard: string }): number =>
  Number.parseInt(digits.replaceAll(TAKUMI.CODE_POINT_WILDCARD, wildcard), TAKUMI.HEXADECIMAL)

const toRange = (range: string): [number, number] => {
  const { first, last } = takumiZodSchemas.codePoints.parse(TAKUMI.CODE_POINTS.exec(range.trim())?.groups)

  return [
    codePoint({ digits: first, wildcard: TAKUMI.LOWEST_HEX_DIGIT }),
    codePoint({ digits: last ?? first, wildcard: TAKUMI.HIGHEST_HEX_DIGIT }),
  ]
}

export const parseUnicodeRange = (ranges: string): [number, number][] =>
  ranges.split(TAKUMI.RANGE_LIST_SEPARATOR).map((range) => toRange(range))

interface FontFace {
  readonly data: () => Promise<Buffer>
  readonly name: string
  readonly unicodeRange?: [number, number][]
}

const readFontFace = ({ body, directory }: { readonly body: string; readonly directory: string }): FontFace => {
  const { family, unicodeRange, url } = takumiZodSchemas.fontFace.parse({
    ...TAKUMI.FONT_FACE_FAMILY.exec(body)?.groups,
    ...TAKUMI.FONT_FACE_SOURCE.exec(body)?.groups,
    ...TAKUMI.FONT_FACE_UNICODE_RANGE.exec(body)?.groups,
  })

  return {
    data: () => readFile(join(directory, url)),
    name: registeredFamily(family),
    ...(unicodeRange && { unicodeRange: parseUnicodeRange(unicodeRange) }),
  }
}

export const readFontFaces = ({ directory, stylesheet }: { readonly directory: string; readonly stylesheet: string }): FontFace[] =>
  Array.from(stylesheet.matchAll(TAKUMI.FONT_FACE), ({ groups }) => takumiZodSchemas.fontFaceBlock.parse(groups).body)
    .filter((body) => TAKUMI.FONT_FACE_SOURCE.test(body))
    .map((body) => readFontFace({ body, directory }))

export const loadFontFaces = async (): Promise<FontFace[]> => {
  const faces = await Promise.all(
    TAKUMI.FONT_SOURCES.map(async ({ directory, stylesheet }) =>
      readFontFaces({ directory, stylesheet: await readFile(stylesheet, "utf8") }),
    ),
  )

  return faces.flat()
}
