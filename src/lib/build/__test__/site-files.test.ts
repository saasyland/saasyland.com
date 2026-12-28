import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vite-plus/test"

import { SITE_ICONS } from "~/src/modules/_core/constants/site-icons"
import { WEB_MANIFEST } from "~/src/modules/_core/constants/web-manifest"
import type { StaticFiles } from "~/src/modules/_core/types/static-files"

import { siteIconFiles, webManifest, writeSiteFiles } from "~/src/lib/build/site-files"
import { createContentDirectory } from "~/src/lib/testing/lib/content-directory"

const FAVICON = "favicon"

const render = {
  favicon: () => Promise.resolve(Buffer.from(FAVICON)),
  logo: (size: number) => Promise.resolve(Buffer.from(`logo ${size}`)),
}

const drawn = async (files: ReadonlyMap<string, StaticFiles["draw"]>): Promise<Record<string, string>> =>
  Object.fromEntries(await Promise.all([...files].map(async ([path, draw]): Promise<[string, string]> => [path, String(await draw())])))

describe(siteIconFiles, () => {
  it("draws the favicon, the logo at each icon size, the SVG icon and the web manifest", async () => {
    await expect(drawn(siteIconFiles(render))).resolves.toStrictEqual({
      [SITE_ICONS.FAVICON.PATH]: FAVICON,
      [SITE_ICONS.SVG.PATH]: SITE_ICONS.SVG_CONTENT,
      [SITE_ICONS.APPLE_TOUCH.PATH]: `logo ${SITE_ICONS.APPLE_TOUCH.SIZE}`,
      ...Object.fromEntries(WEB_MANIFEST.ICONS.map(({ PATH, SIZE }) => [PATH, `logo ${SIZE}`])),
      [WEB_MANIFEST.PATH]: webManifest(),
    })
  })
})

describe(writeSiteFiles, () => {
  it("writes each drawn file under the directory, creating its folders", async () => {
    const directory = createContentDirectory({})
    const [manifestIcon] = WEB_MANIFEST.ICONS

    await writeSiteFiles({ directory, files: siteIconFiles(render) })

    expect(readFileSync(join(directory, SITE_ICONS.FAVICON.PATH), "utf8")).toBe(FAVICON)
    expect(readFileSync(join(directory, WEB_MANIFEST.PATH), "utf8")).toBe(webManifest())
    expect(readFileSync(join(directory, manifestIcon.PATH), "utf8")).toBe(`logo ${manifestIcon.SIZE}`)
  })
})
