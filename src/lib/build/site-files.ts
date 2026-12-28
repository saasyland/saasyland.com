import { mkdir, writeFile } from "node:fs/promises"
import { dirname, join } from "node:path"

import type { createSocialCardRenderer } from "~/src/integrations/takumi/takumi.render"

import { SEO } from "~/src/modules/_core/constants/seo"
import { SITE_ICONS } from "~/src/modules/_core/constants/site-icons"
import { THEME } from "~/src/modules/_core/constants/theme"
import { WEB_MANIFEST } from "~/src/modules/_core/constants/web-manifest"
import type { StaticFiles } from "~/src/modules/_core/types/static-files"
import { iconSizes } from "~/src/modules/_core/utils/seo"

import { APP_NAME } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const JSON_INDENT = 2

export const webManifest = (): string =>
  `${JSON.stringify(
    {
      background_color: THEME.COLORS.light.background,
      display: "browser",
      icons: WEB_MANIFEST.ICONS.map(({ PATH, SIZE }) => ({ sizes: iconSizes(SIZE), src: PATH, type: SEO.SOCIAL_IMAGE.TYPE })),
      name: APP_NAME,
      short_name: APP_NAME,
      start_url: ROUTES.HOME,
      theme_color: THEME.COLORS.light.background,
    },
    undefined,
    JSON_INDENT,
  )}\n`

export const siteIconFiles = (
  render: Pick<Awaited<ReturnType<typeof createSocialCardRenderer>>, "favicon" | "logo">,
): Map<string, StaticFiles["draw"]> =>
  new Map<string, StaticFiles["draw"]>([
    [SITE_ICONS.FAVICON.PATH, () => render.favicon()],
    [SITE_ICONS.SVG.PATH, () => Promise.resolve(SITE_ICONS.SVG_CONTENT)],
    [SITE_ICONS.APPLE_TOUCH.PATH, () => render.logo(SITE_ICONS.APPLE_TOUCH.SIZE)],
    ...WEB_MANIFEST.ICONS.map(({ PATH, SIZE }): [string, StaticFiles["draw"]] => [PATH, () => render.logo(SIZE)]),
    [WEB_MANIFEST.PATH, () => Promise.resolve(webManifest())],
  ])

export const writeSiteFiles = async ({
  directory,
  files,
}: {
  readonly directory: string
  readonly files: ReadonlyMap<string, StaticFiles["draw"]>
}): Promise<void> => {
  await Promise.all(
    [...files].map(async ([path, draw]) => {
      const target = join(directory, path)

      await mkdir(dirname(target), { recursive: true })
      await writeFile(target, await draw())
    }),
  )
}
