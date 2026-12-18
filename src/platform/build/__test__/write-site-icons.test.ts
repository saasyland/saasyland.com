import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vite-plus/test"
import * as zod from "zod"

import { writeSiteIcons } from "~/src/platform/build/write-site-icons"
import { createContentDirectory } from "~/src/platform/testing/lib/content-directory"
import { withScriptArguments } from "~/src/platform/testing/lib/program-output"

import { SITE_ICONS, SVG_ICON, WEB_MANIFEST, WEB_MANIFEST_CONTENT } from "~/src/modules/_core/constants/seo"

const PNG_SIGNATURE = Buffer.from("89504E470D0A1A0A", "hex")
const ICO_SIGNATURE = Buffer.from("00000100", "hex")
const PNG_ICONS = [SITE_ICONS.APPLE_TOUCH, ...SITE_ICONS.MANIFEST]

describe("writeSiteIcons", () => {
  it("draws every site icon and the web app manifest into the folder the dev server serves them from", async () => {
    const directory = join(createContentDirectory({}), "site-icons")
    withScriptArguments([directory])

    await writeSiteIcons()

    const signatureOf = ({ length, path }: { readonly length: number; readonly path: string }): Buffer =>
      readFileSync(join(directory, path)).subarray(0, length)

    expect(signatureOf({ length: ICO_SIGNATURE.length, path: SITE_ICONS.FAVICON.PATH })).toStrictEqual(ICO_SIGNATURE)
    expect(PNG_ICONS.map(({ PATH }) => signatureOf({ length: PNG_SIGNATURE.length, path: PATH }))).toStrictEqual(
      PNG_ICONS.map(() => PNG_SIGNATURE),
    )
    expect(readFileSync(join(directory, SITE_ICONS.SVG.PATH), "utf8")).toBe(SVG_ICON)
    expect(readFileSync(join(directory, WEB_MANIFEST.PATH), "utf8")).toBe(WEB_MANIFEST_CONTENT)
  })

  it("refuses to run without the folder to write into", async () => {
    withScriptArguments([])

    await expect(writeSiteIcons()).rejects.toThrow(zod.ZodError)
  })
})
