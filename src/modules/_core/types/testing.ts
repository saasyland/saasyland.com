import type { MessageFormatElement } from "@formatjs/icu-messageformat-parser"
import type { models } from "@polar-sh/sdk/2026-10"
import type { QueryClient } from "@tanstack/react-query"
import type { AbstractIntlMessages } from "use-intl"
import type * as zod from "zod"

import type { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import type { Auth } from "~/src/integrations/better-auth/auth.types"
import type { Polar } from "~/src/integrations/polar/polar.types"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import type { TESTING } from "~/src/modules/_core/constants/testing"
import type { Account } from "~/src/modules/account/account.types"
import type { User } from "~/src/modules/user/user.types"

export interface Testing {
  account: Pick<User["select"], "email" | "name"> & {
    readonly password: string
  }
  browserState: {
    readonly cookie?: string
    readonly country?: string
  }
  checkoutBuyer: {
    readonly headers: Headers
    readonly userId: User["select"]["id"]
  }
  credentials: {
    readonly address?: string
    readonly key: string
    readonly machine: string
  }
  endpoint: {
    method: string
    pattern: URLPattern
    respond: (call: Testing["endpointCall"]) => Promise<Response>
    scope: Polar["scope"]
  }
  endpointCall: {
    readonly match: URLPatternResult
    readonly request: Request
  }
  fakeExecutable: {
    readonly calls: () => string[][]
    readonly path: string
  }
  gitRepository: {
    readonly clonePartially: (filter: (typeof TESTING.PARTIAL_CLONE_FILTER)[keyof typeof TESTING.PARTIAL_CLONE_FILTER]) => string
    readonly cloneShallow: () => string
    readonly commit: (commit: { readonly committedAt: string; readonly subject: string }) => string
    readonly path: string
    readonly removeFile: (file: string) => void
    readonly tag: (name: string) => void
    readonly writeFile: (written: { readonly file: string; readonly source: object | string }) => void
  }
  gridRow: {
    readonly age: number
    readonly id: string
    readonly joined: Date
    readonly name: string
    readonly role: string
    readonly team: string
  }
  jsonObject: Readonly<Record<string, zod.core.util.JSONType>>
  licenseBuyer: {
    readonly grant: models.BenefitGrantLicenseKeysWebhook
    readonly key: string
    readonly order: models.Order
  }
  message: {
    readonly id: string
    readonly nodes: MessageFormatElement[]
    readonly value: string
  }
  page: {
    readonly account?: Auth["sessionUser"]
    readonly locale?: I18n["locale"]
    readonly path: string
    readonly seed?: (queryClient: QueryClient) => void
  }
  polarCatalogue: {
    readonly discounts?: readonly Testing["polarDiscount"][]
    readonly licenseKeyBenefits: readonly Testing["polarLicenseKeyBenefit"][]
    readonly products: readonly Testing["polarProduct"][]
  }
  polarDiscount: {
    readonly basisPoints: number
    readonly code?: models.DiscountPercentageOnceForeverDuration["code"]
    readonly id: string
    readonly metadata: Readonly<Record<string, string>>
    readonly name: string
    readonly products: readonly Testing["polarProduct"][]
  }
  polarDiscountRequest: {
    readonly amounts?: Readonly<Record<string, number>>
    readonly basis_points?: number
    readonly code: string
    readonly duration: models.DiscountDuration
    readonly duration_in_months?: number
    readonly ends_at?: string
    readonly max_redemptions?: number
    readonly name: string
  }
  polarLicenseKeyBenefit: {
    readonly activationLimit: number | null
    readonly id: string
    readonly prefix: string
    readonly products: readonly Testing["polarProduct"][]
  }
  polarOrganisation: {
    readonly discounts: readonly models.Discount[]
    readonly endpoints: readonly models.WebhookEndpoint[]
    readonly organization: models.Organization
    readonly products: readonly models.Product[]
  }
  polarProduct: {
    readonly benefits?: readonly models.Benefit[]
    readonly description?: string | null
    readonly id: string
    readonly isArchived?: boolean
    readonly name: string
    readonly price: { readonly amount: number; readonly currency: string }
    readonly prices?: readonly models.ProductPrice[]
    readonly recurringInterval: models.RecurringInterval | null
    readonly requiredCheckboxes?: readonly string[]
    readonly visibility?: models.ProductVisibility
  }
  providerDouble: {
    readonly origin: string
    readonly reset?: () => void
    readonly respond: (request: Request) => Promise<Response>
  }
  scriptedAnswer: {
    readonly args: readonly string[]
    readonly readsInput?: boolean
    readonly status?: number
    readonly stdout?: object | string
  }
  scriptedExecutable: Testing["fakeExecutable"] & {
    readonly inputs: () => string[]
  }
  settingsPage: {
    readonly accounts?: readonly Account["linked"][]
    readonly locale?: I18n["locale"]
    readonly messages?: AbstractIntlMessages
    readonly path?: string
    readonly seed?: (queryClient: QueryClient) => void
    readonly session?: ReturnType<typeof createAuthSessionFixture> | null
  }
  tableRows: {
    readonly insert: (owner: { readonly expiresAt: Date; readonly userId: User["select"]["id"] }) => readonly PromiseLike<
      readonly {
        readonly createdAt: Date
        readonly updatedAt: Date
      }[]
    >[]
    readonly owned?: (userId: string) => PromiseLike<readonly object[]>
  }
}
