import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vite-plus/test"

import { type DrawFile, siteIconFiles, writeSiteFiles } from "~/src/platform/site-files"
import { createContentDirectory } from "~/src/platform/testing/lib/content-directory"

import { SITE_ICONS, SVG_ICON, WEB_MANIFEST, WEB_MANIFEST_CONTENT } from "~/src/modules/_core/constants/seo"

const FAVICON = "favicon"

const render = {
  favicon: () => Promise.resolve(Buffer.from(FAVICON)),
  logo: (size: number) => Promise.resolve(Buffer.from(`logo ${String(size)}`)),
}

const drawn = async (files: ReadonlyMap<string, DrawFile>): Promise<Record<string, string>> =>
  Object.fromEntries(await Promise.all([...files].map(async ([path, draw]): Promise<[string, string]> => [path, String(await draw())])))

describe("siteIconFiles", () => {
  it("draws the favicon, the logo at each icon size, the SVG icon and the web manifest", async () => {
    await expect(drawn(siteIconFiles(render))).resolves.toStrictEqual({
      [SITE_ICONS.FAVICON.PATH]: FAVICON,
      [SITE_ICONS.SVG.PATH]: SVG_ICON,
      [SITE_ICONS.APPLE_TOUCH.PATH]: `logo ${String(SITE_ICONS.APPLE_TOUCH.SIZE)}`,
      ...Object.fromEntries(SITE_ICONS.MANIFEST.map(({ PATH, SIZE }) => [PATH, `logo ${String(SIZE)}`])),
      [WEB_MANIFEST.PATH]: WEB_MANIFEST_CONTENT,
    })
  })
})

describe("writeSiteFiles", () => {
  it("writes each drawn file under the directory, creating its folders", async () => {
    const directory = createContentDirectory({})
    const [manifestIcon] = SITE_ICONS.MANIFEST

    await writeSiteFiles({ directory, files: siteIconFiles(render) })

    expect(readFileSync(join(directory, SITE_ICONS.FAVICON.PATH), "utf8")).toBe(FAVICON)
    expect(readFileSync(join(directory, WEB_MANIFEST.PATH), "utf8")).toBe(WEB_MANIFEST_CONTENT)
    expect(readFileSync(join(directory, manifestIcon.PATH), "utf8")).toBe(`logo ${String(manifestIcon.SIZE)}`)
  })
})
