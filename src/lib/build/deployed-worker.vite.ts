import { existsSync } from "node:fs"
import { resolve } from "node:path"
import { BuildEnvironment, type Plugin } from "vite-plus"
import { exactRegex } from "vite/rolldown/pluginutils"

import { PAGE_MODULE } from "../../integrations/fumadocs/fumadocs.changelog.vite.ts"
import { DOCS_PAGES_MODULE } from "../../integrations/fumadocs/fumadocs.indexes.vite.ts"
import { APP_SLUG } from "../../presentation/branding/index.ts"

const COMPILED_PAGE = /\/content\/(?:blog|docs)\/.+\.mdx$/u

const PRERENDERED_ONLY_MESSAGES = /\/messages\/[\w-]+\/pages\.(?:landing|legal\..+)\.json$/u

const standIn = ({ code, name, sources }: { readonly code: string; readonly name: string; readonly sources: RegExp[] }): Plugin => ({
  load: { filter: { id: exactRegex(`\0${name}`) }, handler: () => code },
  name,
  resolveId: { filter: { id: sources }, handler: () => `\0${name}`, order: "pre" },
})

const STAND_INS = [
  standIn({
    code: `throw new Error("The deployed Worker serves the docs pages, the changelog pages and the blog posts prerendered and never compiles them")`,
    name: `${APP_SLUG}:prerendered-page`,
    sources: [COMPILED_PAGE, PAGE_MODULE],
  }),
  standIn({
    code: "export default {}",
    name: `${APP_SLUG}:prerendered-data`,
    sources: [DOCS_PAGES_MODULE, PRERENDERED_ONLY_MESSAGES],
  }),
]

const withStandIns = (worker: BuildEnvironment): BuildEnvironment => {
  const config = worker.getTopLevelConfig()
  const environment = { ...worker.config, plugins: [...worker.plugins, ...STAND_INS] }

  return new BuildEnvironment(
    worker.name,
    { ...config, environments: { ...config.environments, [worker.name]: environment } },
    { options: { build: { emitAssets: false } } },
  )
}

export const deployedWorker = (): Plugin => ({
  buildApp: {
    async handler(builder) {
      const { client, ssr } = builder.environments
      if (client && ssr && existsSync(resolve(client.config.root, client.config.build.outDir, "index.html"))) {
        await builder.build(withStandIns(ssr))

        return
      }

      throw new Error("The deployed Worker is built from the ssr environment, after the client has its prerendered pages")
    },

    order: "post",
  },
  enforce: "post",
  name: `${APP_SLUG}:deployed-worker`,
})
