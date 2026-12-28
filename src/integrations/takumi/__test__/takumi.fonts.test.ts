import { readFile } from "node:fs/promises"
import { describe, expect, it } from "vite-plus/test"
import * as zod from "zod"

import { TAKUMI } from "~/src/integrations/takumi/takumi.constants"
import { SOCIAL_CARD_FONT_VARIABLES, loadFontFaces, parseUnicodeRange, readFontFaces } from "~/src/integrations/takumi/takumi.fonts"

import { present } from "~/src/lib/testing/lib/present"

import { APP_NAME } from "~/src/presentation/branding"

const STYLESHEET = `
@font-face {
  font-family: Geist;
  src: url("/fonts/latin.woff2") format("woff2");
  unicode-range:
    U+??, U+131,
    U+2000-206F;
}

@font-face {
  font-family: 'Noto Sans JP Variable';
  src: url(./files/japanese.woff2) format('woff2-variations');
}

@font-face {
  font-family: Geist Fallback;
  src: local(Arial);
}
`

const FIRST_FONT_URL = /url\("(?<url>[^"]+)"\)/u

const codePoint = (digits: string): number => Number.parseInt(digits, 16)

describe(parseUnicodeRange, () => {
  it("reads single code points, ranges and wildcards", () => {
    expect(parseUnicodeRange("U+??, U+131, U+2000-206F, U+4??")).toStrictEqual([
      [codePoint("00"), codePoint("FF")],
      [codePoint("131"), codePoint("131")],
      [codePoint("2000"), codePoint("206F")],
      [codePoint("400"), codePoint("4FF")],
    ])
  })

  it("refuses text that is not a unicode range", () => {
    expect(() => parseUnicodeRange("latin")).toThrow(zod.ZodError)
  })
})

describe(readFontFaces, () => {
  it("registers every face with a file under the site's own family name, with its unicode range", () => {
    const faces = readFontFaces({ directory: "fixtures", stylesheet: STYLESHEET })

    expect(faces.map(({ name, unicodeRange }) => ({ name, unicodeRange }))).toStrictEqual([
      { name: `${APP_NAME} Geist`, unicodeRange: parseUnicodeRange("U+??, U+131, U+2000-206F") },
      { name: `${APP_NAME} Noto Sans JP Variable`, unicodeRange: undefined },
    ])
  })

  it("reads a face from the file its stylesheet names, relative to the directory the site serves it from", async () => {
    const [face] = readFontFaces({
      directory: "missing-directory",
      stylesheet: '@font-face { font-family: Geist; src: url("/fonts/latin.woff2"); }',
    })

    await expect(present(face).data()).rejects.toThrow("missing-directory/fonts/latin.woff2")
  })

  it("refuses a face without a family", () => {
    expect(() => readFontFaces({ directory: "public", stylesheet: '@font-face { src: url("/fonts/a.woff2"); }' })).toThrow(zod.ZodError)
  })
})

describe(loadFontFaces, () => {
  it("loads the faces the site serves and the Japanese faces for every family the cards name", async () => {
    const faces = await loadFontFaces()
    const names = new Set(faces.map(({ name }) => name))

    expect(Object.values(TAKUMI.FONT_FAMILY).filter((family) => !names.has(`${APP_NAME} ${family}`))).toStrictEqual([])
  })

  it("reads the site's faces from public/, where the site serves them", async () => {
    const [face] = await loadFontFaces()
    const firstUrl = FIRST_FONT_URL.exec(await readFile("src/presentation/styles/fonts.css", "utf8"))?.groups?.["url"]

    await expect(present(face).data()).resolves.toStrictEqual(await readFile(`public${present(firstUrl)}`))
  })
})

describe("the fonts of a social card", () => {
  it("stacks the Japanese face behind both card families", () => {
    expect(SOCIAL_CARD_FONT_VARIABLES.style).toStrictEqual({
      "--font-geist-mono": `"${APP_NAME} Geist Mono", "${APP_NAME} Noto Sans JP Variable"`,
      "--font-geist-sans": `"${APP_NAME} Geist", "${APP_NAME} Noto Sans JP Variable"`,
    })
  })
})
