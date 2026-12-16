import { mkdir, writeFile } from "node:fs/promises"
import { dirname, join } from "node:path"
import * as zod from "zod"

import { createSocialCardRenderer } from "~/src/integrations/takumi/takumi.render"

import { SITE_ICONS, SVG_ICON, WEB_MANIFEST } from "~/src/modules/_core/constants/seo"

import { WEB_MANIFEST_CONTENT } from "~/src/lib/site-icons"

import { scriptArguments } from "~/scripts/run-command"

type SocialCardRenderer = Awaited<ReturnType<typeof createSocialCardRenderer>>

export type DrawFile = () => Promise<Buffer | Uint8Array | string>

export const siteIconFiles = (render: SocialCardRenderer): Map<string, DrawFile> =>
  new Map<string, DrawFile>([
    [SITE_ICONS.FAVICON.PATH, () => render.favicon()],
    [SITE_ICONS.SVG.PATH, () => Promise.resolve(SVG_ICON)],
    [SITE_ICONS.APPLE_TOUCH.PATH, () => render.logo(SITE_ICONS.APPLE_TOUCH.SIZE)],
    ...SITE_ICONS.MANIFEST.map(({ PATH, SIZE }): [string, DrawFile] => [PATH, () => render.logo(SIZE)]),
    [WEB_MANIFEST.PATH, () => Promise.resolve(WEB_MANIFEST_CONTENT)],
  ])

export const writeSiteFiles = async (directory: string, files: ReadonlyMap<string, DrawFile>): Promise<void> => {
  await Promise.all(
    [...files].map(async ([path, draw]) => {
      const target = join(directory, path)

      await mkdir(dirname(target), { recursive: true })
      await writeFile(target, await draw())
    }),
  )
}

if (import.meta.main) {
  const [directory] = zod.tuple([zod.string().min(1)]).parse(scriptArguments())

  await writeSiteFiles(directory, siteIconFiles(await createSocialCardRenderer()))
}
