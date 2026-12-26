import { getWorkerAssetsDir, getWorkerBundleDir } from "@cloudflare/build-output-utils"
import { Miniflare, Response, fetch } from "miniflare"
import { globSync, readFileSync } from "node:fs"
import { join } from "node:path"
import * as zod from "zod"

import { readWorker, secretNames } from "~/src/integrations/cloudflare-workers/workers.config"
import { BINDING_TYPE } from "~/src/integrations/cloudflare-workers/workers.constants"
import { DRIZZLE_PROJECT } from "~/src/integrations/drizzle-orm/drizzle.config"
import { readMigrations } from "~/src/integrations/drizzle-orm/drizzle.migrations"

import { CONTENT_TYPE, ENVIRONMENT, HTTP_STATUS, SITE_ORIGINS } from "~/src/modules/_core/constants/api"
import { LOCAL_SERVER_ORIGIN } from "~/src/modules/_core/constants/local-server"

import { administratorCookie } from "~/src/lib/build/administrator-session"

import { testEnvironment } from "~/e2e/data/test-environment"
import { ROUTES } from "~/src/routes"

const ORIGINS = { ...SITE_ORIGINS, [ENVIRONMENT.TEST]: LOCAL_SERVER_ORIGIN }

const secretSchema = zod.string().transform((value) => ({ type: BINDING_TYPE.TEXT, value }))

interface PageVisits {
  readonly cookieOf: (env: Cloudflare.Env) => Promise<string>
  readonly pages: readonly string[]
  readonly status: number
}

const visitorCookie = () => Promise.resolve("")

const WORKER_RENDERED_PAGES: readonly PageVisits[] = [
  { cookieOf: administratorCookie, pages: [ROUTES.ADMIN.INDEX, ROUTES.APP.INDEX], status: HTTP_STATUS.OK },
  {
    cookieOf: visitorCookie,
    pages: [ROUTES.API.INDEX, ROUTES.AUTH.SIGN_IN, ROUTES.COURSES, ROUTES.NEWSLETTER.CONFIRM, ROUTES.PREVIEW.LANDING],
    status: HTTP_STATUS.OK,
  },
  {
    cookieOf: visitorCookie,
    pages: ["/unknown-page", "/blog/unknown-post", "/docs/unknown-page"],
    status: HTTP_STATUS.NOT_FOUND,
  },
]

interface BuiltWorker {
  readonly environment: keyof typeof ORIGINS
  readonly mainModule: string
  readonly root: string
}

const startWorker = ({ environment, mainModule, root }: BuiltWorker): Miniflare => {
  const { assets, compatibilityDate, env, name } = readWorker(environment)
  const bundle = getWorkerBundleDir(root)
  const secrets = zod.object(Object.fromEntries(secretNames(environment).map((secret) => [secret, secretSchema]))).parse(testEnvironment())

  const modules = globSync("**/*.js", { cwd: bundle }).map(
    (path) => [path, { contents: readFileSync(join(bundle, path), "utf8"), type: "esm" }] as const,
  )

  return new Miniflare({
    workers: [
      {
        config: {
          assets: { ...assets, directory: getWorkerAssetsDir(root), hasUserWorker: true },
          compatibilityDate,
          env: { ...env, ...secrets },
          manifest: { mainModule, modules: Object.fromEntries(modules), modulesRoot: bundle },
          name,
        },
        dev: { outboundService: { handler: () => new Response("", { status: HTTP_STATUS.SERVICE_UNAVAILABLE }), type: "fetcher" } },
      },
    ],
  })
}

const migrateDatabase = async ({ DB, root }: Pick<Cloudflare.Env, "DB"> & Pick<BuiltWorker, "root">): Promise<void> => {
  const statements = readMigrations(join(root, DRIZZLE_PROJECT.out)).flatMap(({ sql }) => sql.split("--> statement-breakpoint"))
  await DB.batch(statements.map((statement) => DB.prepare(statement)))
}

export const verifyWorkerPages = async ({ environment, mainModule, root }: BuiltWorker): Promise<void> => {
  await using resources = new AsyncDisposableStack()
  const miniflare = resources.adopt(startWorker({ environment, mainModule, root }), (server) => server.dispose())
  const env = await miniflare.getBindings<Cloudflare.Env>()
  await migrateDatabase({ DB: env.DB, root })

  const server = await miniflare.ready
  const { host } = new URL(ORIGINS[environment])

  const answers = await Promise.all(
    WORKER_RENDERED_PAGES.map(async ({ cookieOf, pages, status }) => {
      const headers = { Accept: CONTENT_TYPE.HTML, Cookie: await cookieOf(env), Host: host }

      return Promise.all(
        pages.map(async (page) => ({ page, response: await fetch(new URL(page, server), { headers, redirect: "manual" }), status })),
      )
    }),
  )

  const unexpected = answers.flat().find(({ response, status }) => response.status !== status)
  if (unexpected) {
    const { page, response, status } = unexpected

    throw new Error(
      `The built Worker answers ${page} with ${response.status}, not ${status}. It holds no docs, changelog or blog pages, so a page that it renders must not import one`,
    )
  }
}
