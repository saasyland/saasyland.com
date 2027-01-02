import { globSync, readFileSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"

import { getAffonsoProgramId } from "~/src/integrations/affonso/affonso.program"
import { getStarCount } from "~/src/integrations/github/github.star-query"

import { listAccounts } from "~/src/modules/account/use-cases/list-accounts"
import { setPassword } from "~/src/modules/account/use-cases/set-password"
import { getCatalogue } from "~/src/modules/course/use-cases/get-catalogue"
import { getCourse } from "~/src/modules/course/use-cases/get-course"
import { getCourseShowcase } from "~/src/modules/course/use-cases/get-course-showcase"
import { getCurrentCourses } from "~/src/modules/course/use-cases/get-current-courses"
import { acceptInvitation } from "~/src/modules/invitation/use-cases/accept-invitation"
import { claimInvitation } from "~/src/modules/invitation/use-cases/claim-invitation"
import { getInvitation } from "~/src/modules/invitation/use-cases/get-invitation"
import { getCompletedLessons } from "~/src/modules/lesson-progress/use-cases/get-completed-lessons"
import { saveLessonProgress } from "~/src/modules/lesson-progress/use-cases/save-lesson-progress"
import { getLesson } from "~/src/modules/lesson/use-cases/get-lesson"
import { getLessonPlayback } from "~/src/modules/lesson/use-cases/get-lesson-playback"
import { deactivateLicense } from "~/src/modules/license/use-cases/deactivate-license"
import { getCurrentLicense } from "~/src/modules/license/use-cases/get-current-license"
import { getCurrentLicenseActivations } from "~/src/modules/license/use-cases/get-current-license-activations"
import { getCurrentLicenseKey } from "~/src/modules/license/use-cases/get-current-license-key"
import { getUpgradePrice } from "~/src/modules/license/use-cases/get-upgrade-price"
import { replaceLicenseKey } from "~/src/modules/license/use-cases/replace-license-key"
import { startCheckout } from "~/src/modules/license/use-cases/start-checkout"
import { confirmNewsletterSubscription } from "~/src/modules/newsletter-subscriber/use-cases/confirm-newsletter-subscription"
import { getNewsletterSubscription } from "~/src/modules/newsletter-subscriber/use-cases/get-newsletter-subscription"
import { setNewsletterSubscription } from "~/src/modules/newsletter-subscriber/use-cases/set-newsletter-subscription"
import { subscribeToNewsletter } from "~/src/modules/newsletter-subscriber/use-cases/subscribe-to-newsletter"
import { unsubscribeFromNewsletter } from "~/src/modules/newsletter-subscriber/use-cases/unsubscribe-from-newsletter"
import { getCurrentOrderInvoice } from "~/src/modules/order/use-cases/get-current-order-invoice"
import { getCurrentOrders } from "~/src/modules/order/use-cases/get-current-orders"
import { requestCurrentOrderInvoice } from "~/src/modules/order/use-cases/request-current-order-invoice"
import { getActiveSessions } from "~/src/modules/session/use-cases/get-active-sessions"
import { getCurrentSession } from "~/src/modules/session/use-cases/get-current-session"
import { revokeOtherSessions } from "~/src/modules/session/use-cases/revoke-other-sessions"
import { revokeSession } from "~/src/modules/session/use-cases/revoke-session"
import { getCurrentSubscriptions } from "~/src/modules/subscription/use-cases/get-current-subscriptions"
import { getWithdrawalContract } from "~/src/modules/withdrawal/use-cases/get-withdrawal-contract"
import { submitWithdrawal } from "~/src/modules/withdrawal/use-cases/submit-withdrawal"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"

const PUBLIC_SERVER_FUNCTIONS = {
  acceptInvitation,
  confirmNewsletterSubscription,
  getAffonsoProgramId,
  getCatalogue,
  getCourse,
  getCourseShowcase,
  getCurrentSession,
  getInvitation,
  getLesson,
  getLessonPlayback,
  getStarCount,
  submitWithdrawal,
  subscribeToNewsletter,
  unsubscribeFromNewsletter,
}

const SIGNED_IN_SERVER_FUNCTIONS = {
  claimInvitation,
  deactivateLicense,
  getActiveSessions,
  getCompletedLessons,
  getCurrentCourses,
  getCurrentLicense,
  getCurrentLicenseActivations,
  getCurrentLicenseKey,
  getCurrentOrderInvoice,
  getCurrentOrders,
  getCurrentSubscriptions,
  getNewsletterSubscription,
  getUpgradePrice,
  getWithdrawalContract,
  listAccounts,
  replaceLicenseKey,
  requestCurrentOrderInvoice,
  revokeOtherSessions,
  revokeSession,
  saveLessonProgress,
  setNewsletterSubscription,
  setPassword,
  startCheckout,
}

const SOURCE_FILES = globSync("src/**/*.{ts,tsx}", { exclude: ["src/**/__test__/**", "src/lib/testing/**"] })
const SERVER_FUNCTION = "createServerFn("
const HANDLER = ".handler("
const REQUEST_MIDDLEWARE = /\.middleware\(\[[^\]]*?(?:\bauthorized\(|\bsignedIn\b|\bwithRequest\b|\bwithRateLimit\()/u
const PERMISSION_MIDDLEWARE = /\bauthorized\(/u
const SESSION_MIDDLEWARE = /\bsignedIn\b/u
const DECLARED_SERVER_FUNCTION = /\bconst (?<name>\w+) = createServerFn\((?<chain>.*?)\.handler\(/gsu
const SESSION_BEFORE_LIMIT = /\b(?:authorized\(|signedIn\b).*\bwithRateLimit\(/su

const chainsOf = (source: string): string[] =>
  source
    .split(SERVER_FUNCTION)
    .slice(1)
    .map((chain) => chain.slice(0, chain.indexOf(HANDLER) + HANDLER.length))

const unguardedChains = (source: string): string[] =>
  chainsOf(source).filter((chain) => !chain.endsWith(HANDLER) || !REQUEST_MIDDLEWARE.test(chain))

const chainsCountedLate = (source: string): string[] => chainsOf(source).filter((chain) => SESSION_BEFORE_LIMIT.test(chain))

const declaredWithoutPermission = (source: string): { readonly name: string; readonly needsSession: boolean }[] =>
  [...source.matchAll(DECLARED_SERVER_FUNCTION)].flatMap(({ groups: { chain = "", name = "" } = {} }) =>
    PERMISSION_MIDDLEWARE.test(chain) ? [] : [{ name, needsSession: SESSION_MIDDLEWARE.test(chain) }],
  )

const publicServerFunctions = (source: string): string[] =>
  declaredWithoutPermission(source)
    .filter(({ needsSession }) => !needsSession)
    .map(({ name }) => name)

const signedInServerFunctions = (source: string): string[] =>
  declaredWithoutPermission(source)
    .filter(({ needsSession }) => needsSession)
    .map(({ name }) => name)

const foundBy = (find: (source: string) => string[]): string[] =>
  SOURCE_FILES.flatMap((file) => find(readFileSync(file, "utf8"))).toSorted(codeUnitOrder)

const filesWith = (find: (source: string) => string[]): string[] =>
  SOURCE_FILES.flatMap((file) => find(readFileSync(file, "utf8")).map(() => file))

describe("server function middleware", () => {
  it.each([
    "createServerFn({ method: HTTP.METHOD.GET }).handler(() => env.SECRET)",
    "createServerFn({ method: HTTP.METHOD.POST }).middleware([logged]).handler(() => 1)",
    "createServerFn({ method: HTTP.METHOD.POST }).validator((input) => input)",
  ])("finds a chain that runs none of signedIn, authorized(...), withRequest and withRateLimit(...): %s", (source) => {
    expect(unguardedChains(source)).toHaveLength(1)
  })

  it.each([
    "createServerFn({ method: HTTP.METHOD.GET })\n  .middleware([withRequest])\n  .handler(() => 1)",
    'createServerFn({ method: HTTP.METHOD.GET }).middleware([authorized({ blog: ["read"] })]).handler(() => 1)',
    "createServerFn({ method: HTTP.METHOD.POST }).middleware([withRateLimit({ ...RATE_LIMIT.LIMITS.SENSITIVE, mutationKey: ACCOUNT.MUTATION_KEYS.UNLINK }), signedIn]).handler(() => 1)",
  ])("passes a chain that runs one of them first: %s", (source) => {
    expect(unguardedChains(source)).toStrictEqual([])
  })

  it("runs on every server function in src, so none answers without error handling or its checks", () => {
    expect(filesWith(unguardedChains)).toStrictEqual([])
  })

  it("tells the server functions that answer without a session from the ones that need no more than a session", () => {
    const source = [
      "export const getCourse = createServerFn({ method: HTTP.METHOD.GET }).middleware([withRequest]).handler(() => signedIn)",
      "export const getOrders = createServerFn({ method: HTTP.METHOD.GET }).middleware([signedIn]).handler(() => 1)",
      'export const getUsers = createServerFn({ method: HTTP.METHOD.GET }).middleware([authorized({ user: ["list"] })]).handler(() => 1)',
      "export const subscribe = createServerFn({ method: HTTP.METHOD.POST }).middleware([withRateLimit(LIMIT)]).handler(() => 1)",
    ].join("\n")

    expect(publicServerFunctions(source)).toStrictEqual(["getCourse", "subscribe"])
    expect(signedInServerFunctions(source)).toStrictEqual(["getOrders"])
  })

  it("lets only the listed server functions answer without a session, so one that forgot its check is not taken for a public one", () => {
    expect(foundBy(publicServerFunctions)).toStrictEqual(Object.keys(PUBLIC_SERVER_FUNCTIONS).toSorted(codeUnitOrder))
  })

  it("lets only the listed server functions ask for a session and no permission, so one of the console that forgot its permission is found", () => {
    expect(foundBy(signedInServerFunctions)).toStrictEqual(Object.keys(SIGNED_IN_SERVER_FUNCTIONS).toSorted(codeUnitOrder))
  })

  it.each([
    "createServerFn({ method: HTTP.METHOD.POST }).middleware([signedIn, withRateLimit({ ...RATE_LIMIT.LIMITS.SENSITIVE, mutationKey: LICENSE.MUTATION_KEYS.DEACTIVATE })]).handler(() => 1)",
    'createServerFn({ method: HTTP.METHOD.POST })\n  .middleware([\n    authorized({ newsletter: ["send"] }),\n    withRateLimit({ max: 1, window: 1 }),\n  ])\n  .handler(() => 1)',
  ])("finds a chain that asks for the session before it counts the call: %s", (source) => {
    expect(chainsCountedLate(source)).toHaveLength(1)
  })

  it.each([
    "createServerFn({ method: HTTP.METHOD.POST }).middleware([withRateLimit({ max: 1, window: 1 }), signedIn]).handler(() => 1)",
    'createServerFn({ method: HTTP.METHOD.POST })\n  .middleware([\n    withRateLimit({ max: 1, window: 1 }),\n    authorized({ newsletter: ["send"] }),\n  ])\n  .handler(() => 1)',
  ])("passes a chain that counts the call first: %s", (source) => {
    expect(chainsCountedLate(source)).toStrictEqual([])
  })

  it("counts every limited call before it asks for the session, so a refused call counts too", () => {
    expect(filesWith(chainsCountedLate)).toStrictEqual([])
  })
})
