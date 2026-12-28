import * as zod from "zod"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { authZodSchemas } from "~/src/integrations/better-auth/auth.zod"
import { D1 } from "~/src/integrations/cloudflare-d1/d1.constants"
import { GITHUB } from "~/src/integrations/github/github.constants"
import { POLAR_SERVER } from "~/src/integrations/polar/polar.boot"

import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"
import { LANDING_VIDEOS } from "~/src/modules/_core/constants/landing-videos"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import type { LandingVideos } from "~/src/modules/_core/types/landing-videos"
import { ciZodSchemas } from "~/src/modules/_core/zod/ci"
import { fieldsZodSchemas } from "~/src/modules/_core/zod/fields"

const CAPTION = /^(?<locale>[^=]+)=(?<file>.+)$/u

const isLandingVideo = (id: string): id is LandingVideos["id"] => id in LANDING_VIDEOS.SIZES

const pullRequest = zod.object({ headRefName: zod.string(), headRefOid: ciZodSchemas.commitHash, title: zod.string() })

const analysisTarget = zod.union([
  zod.tuple([]).transform(() => ({
    name: GITHUB.MAIN_BRANCH,
    ref: `refs/heads/${GITHUB.MAIN_BRANCH}`,
    scope: { branch: GITHUB.MAIN_BRANCH },
  })),
  zod.tuple([zod.string().regex(/^[1-9]\d*$/u)]).transform(([number]) => ({
    name: `pull request #${number}`,
    ref: `refs/pull/${number}/head`,
    scope: { pullRequest: number },
  })),
])

const environment = zod.enum(ENVIRONMENT.NAME)

const authEnvironment = zod.enum([ENVIRONMENT.NAME.DEVELOPMENT, ENVIRONMENT.NAME.PREVIEW, ENVIRONMENT.NAME.PRODUCTION])

const authProvider = zod.enum([AUTH.PROVIDER.GITHUB, AUTH.PROVIDER.GOOGLE])

const backfillArguments = zod.tuple([environment, zod.literal(PROGRAMS.APPLY_ARGUMENT).optional()])

const caption = zod
  .string()
  .regex(CAPTION, { error: "Expected <locale>=<file.vtt>" })
  .transform((value) => CAPTION.exec(value)?.groups)
  .pipe(zod.object({ file: zod.string(), locale: fieldsZodSchemas.locale }))

const captions = zod.array(caption).default([])

const deployedEnvironment = zod.enum([ENVIRONMENT.NAME.PREVIEW, ENVIRONMENT.NAME.PRODUCTION])

const environmentArgument = zod.tuple([environment])

const gitHubRegistration = (state: string) => zod.object({ code: zod.string().nonempty(), state: zod.literal(state) })

const grantAdminArguments = zod.tuple([environment, zod.string().trim().toLowerCase().pipe(authZodSchemas.email)])

const installedPackage = zod.object({ version: zod.string().regex(/^\d+\.\d+\.\d+$/u) })

const integerFlag = zod.coerce.number().int()

const journey = zod.object({
  conclusion: zod.string(),
  display_title: zod.string(),
  html_url: zod.url(),
  run_started_at: zod.iso.datetime(),
})

const journeys = zod.object({ workflow_runs: zod.array(journey) })

const landingVideo = zod.string().refine(isLandingVideo, { error: `Expected one of ${Object.keys(LANDING_VIDEOS.SIZES).join(", ")}` })

const landingVideos = zod.array(landingVideo)

const localAddress = zod.string().regex(/^127\.0\.0\.1:\d+$/u)

const locales = zod.array(fieldsZodSchemas.locale)

const migrationsArguments = zod.tuple([zod.enum(D1.MIGRATIONS_COMMAND), environment])

const polarSettings = zod.object({ POLAR_ACCESS_TOKEN: zod.string().trim().nonempty(), POLAR_SERVER: zod.enum(POLAR_SERVER) })

const pushedCommit = zod
  .string()
  .regex(/^[\da-f]{40}\t/u, "GitHub has no such branch or pull request")
  .transform((line) => line.slice(0, line.indexOf("\t")))

const shownStarCount = zod.string().transform((shown) => Number(shown.replaceAll(/\D/gu, "")))

export const scriptsZodSchemas = {
  analysisTarget,
  authEnvironment,
  authProvider,
  backfillArguments,
  captions,
  deployedEnvironment,
  environmentArgument,
  gitHubRegistration,
  grantAdminArguments,
  installedPackage,
  integerFlag,
  journey,
  journeys,
  landingVideos,
  localAddress,
  locales,
  migrationsArguments,
  polarSettings,
  pullRequest,
  pushedCommit,
  shownStarCount,
}
