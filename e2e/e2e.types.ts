import type { Browser, BrowserContext, BrowserContextOptions, Page } from "@playwright/test"
import type { models } from "@polar-sh/sdk/2026-10"
import type * as zod from "zod"

import type { Currency } from "~/src/modules/_core/types/currency"
import type { testingZodSchemas } from "~/src/modules/_core/zod/testing"
import type { License } from "~/src/modules/license/license.types"
import type { User } from "~/src/modules/user/user.types"

import type { DEMO_LEARNER } from "~/e2e/data/demo"
import type { FLOW_FEATURE, FLOW_STATUS } from "~/e2e/data/flows"
import type { VISUAL_LOCALES, VISUAL_VIEWPORTS } from "~/e2e/data/visual"
import type { TEST_WORKER_KIND } from "~/e2e/data/worker"
import type { e2eZodSchemas } from "~/e2e/e2e.zod"
import type { AuthPage } from "~/e2e/pages/auth-page"

export interface E2e {
  appOptions: {
    browserDoublesEnabled: boolean
    localeSuggestionEnabled: boolean
  }
  browserTest: E2e["flowTest"] & {
    readonly skipped: boolean
  }
  builtCourse: zod.infer<typeof e2eZodSchemas.builtCourse>
  builtLesson: zod.infer<typeof e2eZodSchemas.builtLesson>
  buyer: {
    readonly email: User["select"]["email"]
    readonly userId: User["select"]["id"]
  }
  cliRun: {
    readonly status: number
    readonly stdout: string
  }
  cliRunner: (args: readonly string[]) => E2e["cliRun"]
  createdUser: Pick<User["select"], "email" | "id">
  demoSeed: (now: number) => Promise<string>
  device: {
    readonly authPage: AuthPage
    readonly context: BrowserContext
    readonly page: Page
  }
  flow:
    | (E2e["flowOutcome"] & {
        readonly status: typeof FLOW_STATUS.COVERED
        readonly tests: readonly [E2e["flowTest"], ...E2e["flowTest"][]]
      })
    | (E2e["flowOutcome"] & {
        readonly reason: string
        readonly status: typeof FLOW_STATUS.MISSING | typeof FLOW_STATUS.TO_BUILD
      })
  flowOutcome: {
    readonly feature: (typeof FLOW_FEATURE)[keyof typeof FLOW_FEATURE]
    readonly id: string
    readonly journeySteps?: readonly string[]
    readonly outcome: string
    readonly tests?: readonly E2e["flowTest"][]
  }
  flowTest: {
    readonly spec: string
    readonly title: string
  }
  githubIdentity: Omit<zod.output<typeof testingZodSchemas.githubIdentity>, "verified"> & {
    readonly verified?: boolean
  }
  googleGrant: zod.output<typeof testingZodSchemas.googleGrant>
  googleIdentity: zod.output<typeof testingZodSchemas.googleIdentity>
  layoutShift: PerformanceEntry & {
    readonly sources: readonly {
      readonly currentRect: DOMRectReadOnly
      readonly node: Node | null
      readonly previousRect: DOMRectReadOnly
    }[]
  }
  machine: {
    readonly cli: string
    readonly env: Readonly<Record<string, string>>
    readonly home: string
  }
  newDevice: {
    readonly browser: Browser
    readonly contextOptions?: BrowserContextOptions
  }
  page: {
    readonly heading?: string
    readonly path: string
    readonly role?: string
  }
  seed: {
    readonly objects: readonly E2e["seedObject"][]
    readonly statements: readonly string[]
  }
  seedObject: {
    readonly binding: {
      [Binding in keyof Cloudflare.Env]-?: Cloudflare.Env[Binding] extends R2Bucket ? Binding : never
    }[keyof Cloudflare.Env]
    readonly file: string
    readonly key: string
    readonly metadata: Readonly<Record<string, string>>
    readonly type: string
  }
  serverFunction: {
    readonly file: string
    readonly id: string
    readonly method: string
    readonly name: string
  }
  signedWebhook: zod.infer<typeof e2eZodSchemas.signedWebhook>
  visualLocale: (typeof VISUAL_LOCALES)[number]
  visualViewport: (typeof VISUAL_VIEWPORTS)[keyof typeof VISUAL_VIEWPORTS]
  workerEntry:
    | {
        readonly kind: typeof TEST_WORKER_KIND.ENDPOINT
        readonly path: string
        readonly respond: (request: { readonly env: Cloudflare.Env; readonly url: URL }) => Promise<Response>
      }
    | {
        readonly kind: typeof TEST_WORKER_KIND.SETUP
        readonly setup: () => void
      }
  demoGuestOrder: {
    readonly buyer: Pick<User["select"], "name">
    readonly country: models.Address["country"]
    readonly currency: Currency["code"]
    readonly daysAgo: number
    readonly isRefunded?: boolean
    readonly tier: License["select"]["tier"]
  }
  demoOrder: Omit<E2e["demoGuestOrder"], "buyer"> & { readonly buyer: typeof DEMO_LEARNER }
}
