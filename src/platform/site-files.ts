import { mkdir, writeFile } from "node:fs/promises"
import { dirname, join } from "node:path"

import type { createSocialCardRenderer } from "~/src/integrations/takumi/takumi.render"

import { SITE_ICONS, SVG_ICON, WEB_MANIFEST, WEB_MANIFEST_CONTENT } from "~/src/modules/_core/constants/seo"

type IconRenderer = Pick<Awaited<ReturnType<typeof createSocialCardRenderer>>, "favicon" | "logo">

export type DrawFile = () => Promise<Buffer | Uint8Array | string>

export const siteIconFiles = (render: IconRenderer): Map<string, DrawFile> =>
  new Map<string, DrawFile>([
    [SITE_ICONS.FAVICON.PATH, () => render.favicon()],
    [SITE_ICONS.SVG.PATH, () => Promise.resolve(SVG_ICON)],
    [SITE_ICONS.APPLE_TOUCH.PATH, () => render.logo(SITE_ICONS.APPLE_TOUCH.SIZE)],
    ...SITE_ICONS.MANIFEST.map(({ PATH, SIZE }): [string, DrawFile] => [PATH, () => render.logo(SIZE)]),
    [WEB_MANIFEST.PATH, () => Promise.resolve(WEB_MANIFEST_CONTENT)],
  ])

export const writeSiteFiles = async ({
  directory,
  files,
}: {
  readonly directory: string
  readonly files: ReadonlyMap<string, DrawFile>
}): Promise<void> => {
  await Promise.all(
    [...files].map(async ([path, draw]) => {
      const target = join(directory, path)

      await mkdir(dirname(target), { recursive: true })
      await writeFile(target, await draw())
    }),
  )
}
