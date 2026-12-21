import { type BrowserContext, type Page, type PlaywrightWorkerOptions, expect } from "@playwright/test"

import { LOCALE_SUGGESTION_STORAGE } from "~/src/modules/_core/constants/locale"

import { test as base } from "~/e2e/fixtures/origin"
import { servePolarCheckout } from "~/e2e/fixtures/polar-checkout"
import { BasePage, RENDERED_LOCATION_KEY, recordRenderedLocations } from "~/e2e/pages/base-page"
import { LandingPage } from "~/e2e/pages/landing-page"

const CSP_VIOLATION = "Content Security Policy violation:"

const PERMISSIONS_POLICY_ERROR = "Error with Permissions-Policy header"

const TRANSLATION_ERROR = /MISSING_MESSAGE|MISSING_FORMAT|INVALID_MESSAGE|FORMATTING_ERROR|No messages\//u

const CLIPBOARD_PERMISSIONS = {
  chromium: ["clipboard-read", "clipboard-write"],
  firefox: [],
  webkit: ["clipboard-read"],
} as const satisfies Record<PlaywrightWorkerOptions["browserName"], readonly string[]>

const reportCspViolations = (prefix: string): void => {
  document.addEventListener("securitypolicyviolation", ({ blockedURI, lineNumber, sourceFile, violatedDirective }) => {
    console.error(`${prefix} ${violatedDirective} blocked ${blockedURI} in ${sourceFile}:${String(lineNumber)}`)
  })
}

const settleLocaleSuggestion = ({ KEY, SETTLED }: typeof LOCALE_SUGGESTION_STORAGE): void => {
  if (globalThis.top === globalThis.self && globalThis.location.protocol.startsWith("http")) {
    globalThis.localStorage.setItem(KEY, SETTLED)
  }
}

const BROWSER_DOUBLES: readonly ((context: BrowserContext) => Promise<void>)[] = [servePolarCheckout]

const consoleMessages = ({
  context,
  matches,
}: {
  readonly context: BrowserContext
  readonly matches: (text: string) => boolean
}): string[] => {
  const messages: string[] = []
  context.on("console", (message) => {
    if (matches(message.text())) {
      messages.push(message.text())
    }
  })

  return messages
}

interface AppFixtures {
  appPage: BasePage
  browserDoubles: void
  checkPermissionsPolicy: void
  checkTranslations: void
  cspViolations: string[]
  landingPage: LandingPage
  localeSuggestion: void
  pageWithoutJavaScript: Page
  readClipboard: () => Promise<string>
  recordRenders: void
}

export interface AppOptions {
  browserDoublesEnabled: boolean
  localeSuggestionEnabled: boolean
}

export const test = base.extend<AppFixtures & AppOptions>({
  appPage: async ({ page }, runWith) => {
    await runWith(new BasePage(page))
  },

  browserDoubles: [
    async ({ browserDoublesEnabled, context }, runWith) => {
      if (browserDoublesEnabled) {
        await Array.fromAsync(BROWSER_DOUBLES, (serve) => serve(context))
      }

      await runWith()
      await context.unrouteAll({ behavior: "wait" })
    },
    { auto: true },
  ],
  browserDoublesEnabled: [true, { option: true }],
  checkPermissionsPolicy: [
    async ({ context }, runWith) => {
      const errors = consoleMessages({ context, matches: (text) => text.startsWith(PERMISSIONS_POLICY_ERROR) })
      await runWith()
      expect(errors, "Every page must send a Permissions-Policy whose features the browser recognizes").toEqual([])
    },
    { auto: true },
  ],
  checkTranslations: [
    async ({ context }, runWith) => {
      const errors = consoleMessages({ context, matches: (text) => TRANSLATION_ERROR.test(text) })
      await runWith()
      expect(errors, "Every visited page must resolve and format its translations").toEqual([])
    },
    { auto: true },
  ],
  cspViolations: [
    async ({ context }, runWith) => {
      const violations = consoleMessages({ context, matches: (text) => text.startsWith(CSP_VIOLATION) })
      await context.addInitScript(reportCspViolations, CSP_VIOLATION)
      await runWith(violations)
      expect(violations, "No page may break its Content Security Policy").toEqual([])
    },
    { auto: true },
  ],

  landingPage: async ({ page }, runWith) => {
    await runWith(new LandingPage(page))
  },

  localeSuggestion: [
    async ({ context, localeSuggestionEnabled }, runWith) => {
      if (!localeSuggestionEnabled) {
        await context.addInitScript(settleLocaleSuggestion, LOCALE_SUGGESTION_STORAGE)
      }

      await runWith()
    },
    { auto: true },
  ],
  localeSuggestionEnabled: [false, { option: true }],

  pageWithoutJavaScript: async ({ browser }, runWith) => {
    const context = await browser.newContext({ javaScriptEnabled: false })
    await runWith(await context.newPage())
    await context.close()
  },

  readClipboard: async ({ browserName, context, page }, runWith) => {
    await context.grantPermissions([...CLIPBOARD_PERMISSIONS[browserName]])
    await runWith(() => page.evaluate(() => navigator.clipboard.readText()))
  },

  recordRenders: [
    async ({ context }, runWith) => {
      await context.addInitScript(recordRenderedLocations, RENDERED_LOCATION_KEY)
      await runWith()
    },
    { auto: true },
  ],
})

export { expect } from "@playwright/test"
