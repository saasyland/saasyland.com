import { type ReactNode, Suspense } from "react"

import { API_BASE_PATH, API_ENDPOINT, API_ERROR_STATUS, API_LIMIT, RATE_LIMIT } from "@saasyland/stack/api"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, render, screen } from "@testing-library/react"
import { adminAc } from "better-auth/plugins/admin/access"
import { IntlProvider } from "use-intl/react"
import { describe, expect, it } from "vite-plus/test"

import { COMMIT_EMOJIS } from "~/src/platform/commit-message"
import { SECRET_PLACEHOLDER_WORDS } from "~/src/platform/deploy-secrets"
import {
  LIVE_SITE_CHECKS,
  LIVE_SITE_CHECK_RETRY_DELAYS_MS,
  LIVE_SITE_CHECK_RETRY_DELAY_MS,
  MISSING_FILE_NAME,
} from "~/src/platform/deployment"
import { appHostsForMode } from "~/src/platform/hosts"
import { LOCAL_SERVER, TEST_SERVER_PORTS } from "~/src/platform/local-server"
import { MISSING_FILE_RECOVERY } from "~/src/platform/missing-file-recovery"
import { IMMUTABLE_FILE_PATH_PREFIXES } from "~/src/platform/static-files"
import { FORMS_OF_ADDRESS } from "~/src/platform/translations/forms-of-address"
import { POLISH_GLOSSARY } from "~/src/platform/translations/glossary-terms"
import { NO_BREAK_SPACES } from "~/src/platform/translations/no-break-spaces"
import { VERSION_CONNECTORS } from "~/src/platform/translations/package-versions"

import { AFFONSO } from "~/src/integrations/affonso/affonso.constants"
import { APP_STATEMENTS } from "~/src/integrations/better-auth/auth.access"
import { AUTH_PROVIDER } from "~/src/integrations/better-auth/auth.constants"
import { R2_DELETE_KEYS_MAX } from "~/src/integrations/cloudflare/r2.constants"
import { QUERY_GC_TIME_MS, QUERY_STALE_TIME_MS, ROUTER_PRELOAD_STALE_TIME_MS } from "~/src/integrations/tanstack-query/query.constants"
import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { CACHE_CONTROL, CACHE_CONTROL_HEADER, CONTENT_TYPE, ENVIRONMENT } from "~/src/modules/_core/constants/api"
import { NAVIGATION_PENDING_MIN_MS, NAVIGATION_PENDING_MS } from "~/src/modules/_core/constants/navigation"
import { IDLE_FALLBACK_DELAY_MS, PRELOAD_INTERACTION_EVENTS } from "~/src/modules/_core/constants/preload"
import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"
import { REFRESH_SCHEDULE_HOURS } from "~/src/modules/_core/constants/schedule"
import { MILLISECONDS_PER_MINUTE, MILLISECONDS_PER_SECOND, SECONDS_PER_HOUR } from "~/src/modules/_core/constants/time"
import { withUtf8Charset } from "~/src/modules/_core/utils/content-type"
import {
  BUNDLE_ARCHIVE_EXTENSION,
  BUNDLE_BINDING,
  BUNDLE_CONTENT_TYPE,
  BUNDLE_METADATA,
  BUNDLE_PATH_PREFIX,
  LICENSE_API_ENDPOINTS,
  LICENSE_API_RETRY_AFTER_SECONDS,
  LICENSE_CHECKOUT_FIELD,
} from "~/src/modules/license/license.constants"
import { RECIPIENT_EMAILS_PER_HOUR } from "~/src/modules/rate-limit/rate-limit.constants"
import { PLAYBACK_TTL_SECONDS } from "~/src/modules/video/video.playback"

import { AFFILIATE_PORTAL_URL, AFFILIATE_PROGRAM, AFFILIATE_TERMS } from "~/src/data/affiliates"
import { OAUTH_PROVIDERS } from "~/src/data/auth"
import { CLI_KEY_LINES, SCAFFOLD_TARGET } from "~/src/data/cli"
import { ANGULARPROJECTS_ACCESS, REACTPROJECTS_ACCESS } from "~/src/data/marketing"
import { REFUND_TERMS } from "~/src/data/refunds"
import { STAR_COUNT_FETCH_TIMEOUT_MS } from "~/src/data/repository-stars"

import { tableRows } from "~/src/presentation/components/custom/repository-fact/__test__/fixtures/repository-table"
import { RepositoryFact } from "~/src/presentation/components/custom/repository-fact/repository-fact"
import { RepositoryTable } from "~/src/presentation/components/custom/repository-fact/repository-table"

import { TEST_ACCOUNTS } from "~/e2e/data/accounts"
import { TEST_COURSE_LICENSE, TEST_LICENSE, TEST_LICENSED_ACCOUNT } from "~/e2e/data/licenses"
import { ROUTES } from "~/src/routes"

const renderInLocale = ({ children, locale }: { readonly children: ReactNode; readonly locale: SupportedLocale }) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <IntlProvider locale={locale} messages={{}} timeZone="UTC">
        <div data-testid="fact">{children}</div>
      </IntlProvider>
    </QueryClientProvider>,
  )

const inUnit = ({ unit, value }: { readonly unit: string; readonly value: number }): string =>
  new Intl.NumberFormat("en-US", { style: "unit", unit, unitDisplay: "long" }).format(value)

const englishList = (words: readonly string[]): string => new Intl.ListFormat("en-US").format(words)

const listItems = (): (string | null)[] => screen.getAllByRole("listitem").map((item) => item.textContent)

describe("RepositoryFact of a table loaded on demand", () => {
  it("prints a list fact that lives in a table loaded on demand, the Polish words checked only in context, once its table has loaded", async () => {
    await act(async () => {
      renderInLocale({
        children: (
          <Suspense>
            <RepositoryFact name="polishContextTerms" />
          </Suspense>
        ),
        locale: "en-US",
      })
      await import("~/.source/repository-facts/glossary")
    })

    expect(screen.getByTestId("fact")).toHaveTextContent(englishList(POLISH_GLOSSARY.contextTerms))
  })
})

describe("RepositoryFact", () => {
  it.each(["en-US", "de-DE"] as const)("prints a measured repository count formatted for %s", (locale) => {
    renderInLocale({
      children: (
        <>
          <RepositoryFact name="testFiles" /> test files
        </>
      ),
      locale,
    })

    const count = screen.getByText(new Intl.NumberFormat(locale).format(REPOSITORY_FACTS.testFiles))
    expect(count).toHaveClass("whitespace-nowrap")
    expect(count.parentElement).toHaveTextContent(`${new Intl.NumberFormat(locale).format(REPOSITORY_FACTS.testFiles)} test files`)
  })

  it.each(["en-US", "pl-PL", "ja-JP"] as const)("prints a duration in the unit the page names for %s", (locale) => {
    renderInLocale({ children: <RepositoryFact name="signedMediaHours" unit="hour" />, locale })

    expect(screen.getByTestId("fact")).toHaveTextContent(
      new Intl.NumberFormat(locale, { style: "unit", unit: "hour", unitDisplay: "long" }).format(PLAYBACK_TTL_SECONDS / SECONDS_PER_HOUR),
    )
  })

  it("prints a percentage with the locale's percent sign", () => {
    renderInLocale({ children: <RepositoryFact name="coverageThreshold" unit="percent" />, locale: "fr-FR" })

    expect(screen.getByTestId("fact").textContent).toBe(
      new Intl.NumberFormat("fr-FR", { style: "unit", unit: "percent" }).format(REPOSITORY_FACTS.coverageThreshold),
    )
  })

  it("prints a text fact as code", () => {
    renderInLocale({ children: <RepositoryFact name="nodeVersion" />, locale: "en-US" })

    expect(screen.getByText(REPOSITORY_FACTS.nodeVersion).tagName).toBe("CODE")
  })

  it("prints the content type that every HTML page is sent with, charset included", () => {
    renderInLocale({ children: <RepositoryFact name="htmlContentType" />, locale: "en-US" })

    expect(screen.getByTestId("fact")).toHaveTextContent(withUtf8Charset(CONTENT_TYPE.HTML))
  })

  it.each(["en-US", "ja-JP"] as const)("prints a list fact as a %s list of code", (locale) => {
    renderInLocale({ children: <RepositoryFact name="supportedLocales" />, locale })

    expect(screen.getByTestId("fact").querySelectorAll("code")).toHaveLength(I18N.SUPPORTED_LOCALES.length)
    expect(screen.getByTestId("fact")).toHaveTextContent(new Intl.ListFormat(locale).format(I18N.SUPPORTED_LOCALES))
  })
})

describe("RepositoryFact of limits, lifetimes and commands", () => {
  it("prints the query cache times in minutes and the router's preload stale time in milliseconds, from the constants the router is created with", () => {
    renderInLocale({
      children: (
        <ul>
          <li>
            <RepositoryFact name="queryStaleTimeMinutes" unit="minute" />
          </li>
          <li>
            <RepositoryFact name="queryGcTimeMinutes" unit="minute" />
          </li>
          <li>
            <RepositoryFact name="routerPreloadStaleTimeMs" unit="millisecond" />
          </li>
        </ul>
      ),
      locale: "en-US",
    })

    expect(listItems()).toEqual([
      ...[QUERY_STALE_TIME_MS, QUERY_GC_TIME_MS].map((milliseconds) =>
        new Intl.NumberFormat("en-US", { style: "unit", unit: "minute", unitDisplay: "long" }).format(
          milliseconds / MILLISECONDS_PER_MINUTE,
        ),
      ),
      new Intl.NumberFormat("en-US", { style: "unit", unit: "millisecond", unitDisplay: "short" }).format(ROUTER_PRELOAD_STALE_TIME_MS),
    ])
  })

  it("prints the cache lifetimes of the KV entries and the retries of the live site check in their units", () => {
    renderInLocale({
      children: (
        <ul>
          <li>
            <RepositoryFact name="starCountFetchTimeoutSeconds" unit="second" />
          </li>
          <li>
            <RepositoryFact name="refreshScheduleHours" unit="hour" />
          </li>
          <li>
            <RepositoryFact name="liveSiteCheckRetries" />
          </li>
          <li>
            <RepositoryFact name="liveSiteCheckRetrySeconds" unit="second" />
          </li>
        </ul>
      ),
      locale: "en-US",
    })

    expect(listItems()).toEqual([
      inUnit({ unit: "second", value: STAR_COUNT_FETCH_TIMEOUT_MS / MILLISECONDS_PER_SECOND }),
      inUnit({ unit: "hour", value: REFRESH_SCHEDULE_HOURS }),
      String(LIVE_SITE_CHECK_RETRY_DELAYS_MS.length),
      inUnit({ unit: "second", value: LIVE_SITE_CHECK_RETRY_DELAY_MS / MILLISECONDS_PER_SECOND }),
    ])
  })

  it("prints the CLI licence API's rate limits from the contract and its retry delay from the licence module", () => {
    renderInLocale({
      children: (
        <ul>
          <li>
            <RepositoryFact name="cliApiRequestsPerAddress" />
          </li>
          <li>
            <RepositoryFact name="cliApiRequestsPerLicenseKey" />
          </li>
          <li>
            <RepositoryFact name="cliApiRetryAfterSeconds" unit="second" />
          </li>
        </ul>
      ),
      locale: "en-US",
    })

    expect(listItems()).toEqual([
      String(RATE_LIMIT.REQUESTS_PER_ADDRESS),
      String(RATE_LIMIT.REQUESTS_PER_LICENSE_KEY),
      new Intl.NumberFormat("en-US", { style: "unit", unit: "second", unitDisplay: "long" }).format(LICENSE_API_RETRY_AFTER_SECONDS),
    ])
  })

  it("prints the CLI commands of the licence page and the landing page's scaffold command from the CLI data", () => {
    renderInLocale({
      children: (
        <ul>
          <li>
            <RepositoryFact name="cliLicenseCommands" />
          </li>
          <li>
            <RepositoryFact name="scaffoldTarget" />
          </li>
        </ul>
      ),
      locale: "en-US",
    })

    expect(listItems()).toEqual([new Intl.ListFormat("en-US").format(CLI_KEY_LINES.map(({ command }) => command)), SCAFFOLD_TARGET])
  })

  it("prints the most keys one R2 delete takes, which the cleanup after a delete splits its keys by", () => {
    renderInLocale({ children: <RepositoryFact name="r2DeleteKeysMax" />, locale: "en-US" })

    expect(screen.getByTestId("fact")).toHaveTextContent(new Intl.NumberFormat("en-US").format(R2_DELETE_KEYS_MAX))
  })

  it("prints the per-recipient email limit that the server-only rate limiter applies", () => {
    renderInLocale({ children: <RepositoryFact name="recipientEmailsPerHour" />, locale: "en-US" })

    expect(screen.getByTestId("fact")).toHaveTextContent(String(RECIPIENT_EMAILS_PER_HOUR))
  })
})

describe("email link facts", () => {
  it.each([
    { name: "emailLinkHours", text: "1 hour", unit: "hour" },
    { name: "resendCooldownSeconds", text: "60 seconds", unit: "second" },
    { name: "verificationPollSeconds", text: "5 seconds", unit: "second" },
  ] as const)("prints $name, which the email links and the verify page use, as $text", ({ name, text, unit }) => {
    renderInLocale({ children: <RepositoryFact name={name} unit={unit} />, locale: "en-US" })

    expect(screen.getByTestId("fact")).toHaveTextContent(text)
  })
})

describe("cache policy facts", () => {
  it.each([
    { name: "cacheControlHourly", policy: CACHE_CONTROL.HOURLY },
    { name: "cacheControlImmutable", policy: CACHE_CONTROL.IMMUTABLE },
    { name: "cacheControlNoStore", policy: CACHE_CONTROL.NO_STORE },
    { name: "cacheControlPrivate", policy: CACHE_CONTROL.PRIVATE },
    { name: "cacheControlPrivateImmutable", policy: CACHE_CONTROL.PRIVATE_IMMUTABLE },
    { name: "cacheControlRevalidate", policy: CACHE_CONTROL.REVALIDATE },
  ] as const)("prints $name as the header line the responses send, $policy", ({ name, policy }) => {
    renderInLocale({ children: <RepositoryFact name={name} />, locale: "en-US" })

    expect(screen.getByTestId("fact")).toHaveTextContent(`${CACHE_CONTROL_HEADER}: ${policy}`)
  })
})

describe("RepositoryTable", () => {
  it("prints the application statements under the page's column names", () => {
    renderInLocale({ children: <RepositoryTable columns={["Resource", "Actions"]} name="appStatements" />, locale: "en-US" })

    expect(screen.getAllByRole("columnheader").map((header) => header.textContent)).toEqual(["Resource", "Actions"])
    expect(tableRows().slice(1)).toEqual(
      Object.entries(APP_STATEMENTS).map(([resource, actions]) => [resource, new Intl.ListFormat("en-US").format(actions)]),
    )
  })

  it("prints the Better Auth statements granted to admins", () => {
    renderInLocale({ children: <RepositoryTable columns={["Resource", "Actions"]} name="adminStatements" />, locale: "en-US" })

    expect(tableRows().slice(1)).toEqual(
      Object.entries(adminAc.statements).map(([resource, actions]) => [resource, new Intl.ListFormat("en-US").format(actions)]),
    )
  })

  it("prints the commit types with the emoji the commit hook adds", () => {
    renderInLocale({ children: <RepositoryTable columns={["Type", "Emoji"]} name="commitTypes" />, locale: "en-US" })

    expect(tableRows().slice(1)).toEqual(Object.entries(COMMIT_EMOJIS))
  })

  it("prints every CLI licence API endpoint the site serves with its success statuses and error codes", () => {
    renderInLocale({ children: <RepositoryTable columns={["Request", "Success", "Errors"]} name="cliApiEndpoints" />, locale: "en-US" })

    expect(screen.getAllByRole("columnheader").map((header) => header.textContent)).toEqual(["Request", "Success", "Errors"])
    expect(tableRows().slice(1)).toEqual(
      LICENSE_API_ENDPOINTS.map((name) => API_ENDPOINT[name]).map(({ errors, method, route, statuses }) => [
        `${method} ${API_BASE_PATH}${route}`,
        new Intl.ListFormat("en-US").format(statuses.map(String)),
        new Intl.ListFormat("en-US").format(errors),
      ]),
    )
  })

  it("prints the HTTP status of every error those endpoints answer with, and only those", () => {
    renderInLocale({ children: <RepositoryTable columns={["Code", "Status"]} name="cliApiErrors" />, locale: "en-US" })

    const rows = tableRows().slice(1)
    expect(rows).toEqual(
      [...new Set(LICENSE_API_ENDPOINTS.flatMap((name) => API_ENDPOINT[name].errors))].map((code) => [
        code,
        String(API_ERROR_STATUS[code]),
      ]),
    )
  })

  it("prints every seeded account with its role and the tier of its licence", () => {
    renderInLocale({ children: <RepositoryTable columns={["Email", "Role", "Licence"]} name="seededAccounts" />, locale: "en-US" })

    expect(tableRows().slice(1)).toEqual([
      ...TEST_ACCOUNTS.map(({ email, role }) => [email, role, ""]),
      [TEST_LICENSED_ACCOUNT.email, TEST_LICENSED_ACCOUNT.role, TEST_LICENSE.tier],
      [TEST_COURSE_LICENSE.user.email, TEST_COURSE_LICENSE.user.role, TEST_COURSE_LICENSE.tier],
    ])
  })

  it("prints the marks that take a no-break space in every locale", () => {
    const columns = ["Locale", "Before", "After"]

    renderInLocale({ children: <RepositoryTable columns={columns} name="noBreakSpaces" />, locale: "en-US" })

    expect(tableRows().slice(1)).toEqual(
      I18N.SUPPORTED_LOCALES.map((locale) => [
        locale,
        englishList(NO_BREAK_SPACES[locale].before),
        englishList(NO_BREAK_SPACES[locale].after),
      ]),
    )
  })

  it("prints the words that may stand between a package and its version in every locale", () => {
    renderInLocale({ children: <RepositoryTable columns={["Locale", "Between"]} name="versionConnectors" />, locale: "en-US" })

    expect(tableRows().slice(1)).toEqual(I18N.SUPPORTED_LOCALES.map((locale) => [locale, englishList(VERSION_CONNECTORS[locale])]))
  })

  it("prints the sentence-final marks of each group of locales that share them", () => {
    const columns = ["Locales", "Statement", "Question", "Exclamation"]

    renderInLocale({ children: <RepositoryTable columns={columns} name="sentenceEndings" />, locale: "en-US" })

    expect(tableRows().slice(1)).toEqual([
      [englishList(I18N.SUPPORTED_LOCALES.filter((locale) => locale !== "ja-JP")), ".", "?", "!"],
      ["ja-JP", "。", "？", "！"],
    ])
  })

  it("prints the form of address of every translated locale with the forms its check rejects", () => {
    const columns = [
      "Locale",
      "Form",
      "Never",
      "Never inside a sentence",
      "Never ending a sentence",
      "Never starting a clause",
      "Clause openers",
    ]

    renderInLocale({ children: <RepositoryTable columns={columns} name="formsOfAddress" />, locale: "en-US" })

    expect(screen.getAllByRole("columnheader").map((header) => header.textContent)).toEqual(columns)
    expect(tableRows().slice(1)).toEqual(
      I18N.SUPPORTED_LOCALES.filter((locale) => locale !== I18N.DEFAULT_LOCALE).map((locale) => {
        const { clauseOpeners, form, never, neverEndingSentence, neverInsideSentence, neverStartingClause } = FORMS_OF_ADDRESS[locale]

        return [
          locale,
          form,
          englishList(never),
          englishList(neverInsideSentence),
          englishList(neverEndingSentence),
          englishList(neverStartingClause),
          englishList(clauseOpeners),
        ]
      }),
    )
  })
})

describe("CLI template bundles", () => {
  it("prints the bundle URL's lifetime from the contract and the archive's path, key, media type and digest metadata from the licence module", () => {
    renderInLocale({
      children: (
        <ul>
          <li>
            <RepositoryFact name="cliApiBundleUrlTtlSeconds" unit="second" />
          </li>
          <li>
            <RepositoryFact name="cliBundleUrlPath" />
          </li>
          <li>
            <RepositoryFact name="cliBundleKey" />
          </li>
          <li>
            <RepositoryFact name="cliBundleContentType" />
          </li>
          <li>
            <RepositoryFact name="cliBundleDigestMetadata" />
          </li>
        </ul>
      ),
      locale: "en-US",
    })

    expect(listItems()).toEqual([
      new Intl.NumberFormat("en-US", { style: "unit", unit: "second", unitDisplay: "long" }).format(API_LIMIT.BUNDLE_URL_TTL_SECONDS),
      `${BUNDLE_PATH_PREFIX}/<expiry>.<signature>/<version>${BUNDLE_ARCHIVE_EXTENSION}`,
      `<version>${BUNDLE_ARCHIVE_EXTENSION}`,
      BUNDLE_CONTENT_TYPE,
      BUNDLE_METADATA.SHA256,
    ])
  })

  it("prints the BUNDLES bucket of every environment from cloudflare.config.ts", async () => {
    const { bucketName } = await import("~/src/platform/cloudflare-config")
    renderInLocale({ children: <RepositoryTable columns={["Environment", "Bucket"]} name="cliBundleBuckets" />, locale: "en-US" })

    const rows = tableRows().slice(1)
    const expected = rows.map(([environment = ""]) => [environment, bucketName({ binding: BUNDLE_BINDING, mode: environment })])
    expect(new Set(rows.map(([environment]) => environment))).toEqual(new Set(Object.values(ENVIRONMENT)))
    expect(rows).toEqual(expected)
  })
})

describe("OAuth callbacks", () => {
  it("prints the callback paths and URLs of every OAuth provider, and Google's alone, under the auth routes' base path", () => {
    renderInLocale({
      children: (
        <ul>
          <li>
            <RepositoryFact name="oauthCallbackPath" />
          </li>
          <li>
            <RepositoryFact name="oauthCallbackPaths" />
          </li>
          <li>
            <RepositoryFact name="oauthCallbackUrls" />
          </li>
          <li>
            <RepositoryFact name="googleCallbackUrl" />
          </li>
        </ul>
      ),
      locale: "en-US",
    })

    const callback = `${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.CALLBACK}`
    const list = new Intl.ListFormat("en-US")
    expect(listItems()).toEqual([
      `${callback}/<provider>`,
      list.format(OAUTH_PROVIDERS.map(({ id }) => `${callback}/${id}`)),
      list.format(OAUTH_PROVIDERS.map(({ id }) => `https://<host>${callback}/${id}`)),
      `https://<host>${callback}/${AUTH_PROVIDER.GOOGLE}`,
    ])
  })

  it("prints the providers the live site check signs in with and the path it starts each sign-in at", () => {
    renderInLocale({
      children: (
        <ul>
          <li>
            <RepositoryFact name="oauthProviderIds" />
          </li>
          <li>
            <RepositoryFact name="socialSignInPath" />
          </li>
        </ul>
      ),
      locale: "en-US",
    })

    expect(listItems()).toEqual([
      new Intl.ListFormat("en-US").format(OAUTH_PROVIDERS.map(({ id }) => id)),
      `${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.SIGN_IN_SOCIAL}`,
    ])
  })
})

describe("deploy checks", () => {
  it("prints the client ID variables auth:verify checks and the placeholders prepare-deploy-secrets refuses", () => {
    renderInLocale({
      children: (
        <ul>
          <li>
            <RepositoryFact name="oauthClientIdVariables" />
          </li>
          <li>
            <RepositoryFact name="secretPlaceholderBrackets" />
          </li>
          <li>
            <RepositoryFact name="secretPlaceholderWords" />
          </li>
        </ul>
      ),
      locale: "en-US",
    })

    expect(listItems()).toEqual([
      englishList(["AUTH_GITHUB_CLIENT_ID", "AUTH_GOOGLE_CLIENT_ID"]),
      englishList(["[…]", "<…>", "{{…}}"]),
      englishList(SECRET_PLACEHOLDER_WORDS),
    ])
  })
})

describe("live site checks", () => {
  it("names every path the live site check expects an answer from once, though it starts a sign-in there for each provider", () => {
    renderInLocale({ children: <RepositoryFact name="liveSiteCheckPaths" />, locale: "en-US" })

    const paths = LIVE_SITE_CHECKS.filter(({ status }) => status === undefined).map(({ path }) => path)
    const printed = [...screen.getByTestId("fact").querySelectorAll("code")].map((code) => code.textContent)
    expect(printed).toEqual([...new Set(paths)])
    expect(printed.length).toBeLessThan(paths.length)
  })

  it("names apart the files that no build writes, which the live site check expects to be missing", () => {
    renderInLocale({ children: <RepositoryFact name="liveSiteMissingFilePaths" />, locale: "en-US" })

    const printed = [...screen.getByTestId("fact").querySelectorAll("code")].map((code) => code.textContent)
    expect(printed).toEqual(IMMUTABLE_FILE_PATH_PREFIXES.map((prefix) => `${prefix}${MISSING_FILE_NAME}`))
  })

  it("prints how often and how far apart a page asks again for a file that failed to load", () => {
    renderInLocale({
      children: (
        <ul>
          <li>
            <RepositoryFact name="missingFileRecoveryRetries" />
          </li>
          <li>
            <RepositoryFact name="missingFileRecoverySeconds" unit="second" />
          </li>
        </ul>
      ),
      locale: "en-US",
    })

    expect(listItems()).toEqual([
      String(MISSING_FILE_RECOVERY.retries),
      inUnit({ unit: "second", value: MISSING_FILE_RECOVERY.retryDelay / MILLISECONDS_PER_SECOND }),
    ])
  })
})

describe("local test servers", () => {
  it.each([
    { name: "testServerFirstPort", port: TEST_SERVER_PORTS.FIRST },
    { name: "testServerLastPort", port: TEST_SERVER_PORTS.LAST },
  ] as const)("prints $name as a port, without the digit grouping of a number", ({ name, port }) => {
    renderInLocale({ children: <RepositoryFact name={name} />, locale: "en-US" })

    expect(screen.getByTestId("fact")).toContainHTML(`<code>${String(port)}</code>`)
    expect(appHostsForMode(ENVIRONMENT.TEST)).toContain(`${LOCAL_SERVER.HOST}:${String(port)}`)
  })
})

describe("licence refund terms", () => {
  it.each(["en-US", "de-DE", "uk-UA"] as const)("prints the refund period in days for %s, from the refund terms", (locale) => {
    renderInLocale({ children: <RepositoryFact name="refundWithdrawalDays" unit="day" />, locale })

    expect(screen.getByTestId("fact")).toHaveTextContent(
      new Intl.NumberFormat(locale, { style: "unit", unit: "day", unitDisplay: "long" }).format(REFUND_TERMS.WITHDRAWAL_DAYS),
    )
  })

  it("prints the days a refund for a withdrawal is due within, from the refund terms", () => {
    renderInLocale({ children: <RepositoryFact name="refundReimbursementDays" unit="day" />, locale: "en-US" })

    expect(screen.getByTestId("fact")).toHaveTextContent(`${String(REFUND_TERMS.REIMBURSEMENT_DAYS)} days`)
  })

  it("prints the slug of the checkout's consent field as code", () => {
    renderInLocale({ children: <RepositoryFact name="licenseWithdrawalConsentField" />, locale: "en-US" })

    expect(screen.getByText(LICENSE_CHECKOUT_FIELD.WITHDRAWAL_CONSENT).tagName).toBe("CODE")
  })
})

describe("affiliate terms", () => {
  it.each(["en-US", "pl-PL"] as const)("prints the commission hold in days for %s, from the affiliate terms", (locale) => {
    renderInLocale({ children: <RepositoryFact name="affiliateHoldDays" unit="day" />, locale })

    expect(screen.getByTestId("fact")).toHaveTextContent(
      new Intl.NumberFormat(locale, { style: "unit", unit: "day", unitDisplay: "long" }).format(AFFILIATE_TERMS.HOLD_DAYS),
    )
  })

  it("prints the programme's status, commission, cookie duration, payout, partner portal and referral parameters, from the code", () => {
    renderInLocale({
      children: (
        <ul>
          <li>
            <RepositoryFact name="affiliateProgram" />
          </li>
          <li>
            <RepositoryFact name="affiliateCommissionPercent" unit="percent" />
          </li>
          <li>
            <RepositoryFact name="affiliateCookieDays" unit="day" />
          </li>
          <li>
            <RepositoryFact name="affiliateMinimumPayout" unit="payout" />
          </li>
          <li>
            <RepositoryFact name="affiliatePayoutCurrency" />
          </li>
          <li>
            <RepositoryFact name="affiliatePortalUrl" />
          </li>
          <li>
            <RepositoryFact name="affonsoReferralParams" />
          </li>
        </ul>
      ),
      locale: "en-US",
    })

    expect(listItems()).toEqual([
      AFFILIATE_PROGRAM,
      new Intl.NumberFormat("en-US", { style: "unit", unit: "percent" }).format(AFFILIATE_TERMS.COMMISSION_PERCENT),
      inUnit({ unit: "day", value: AFFILIATE_TERMS.COOKIE_DAYS }),
      new Intl.NumberFormat("en-US", {
        currency: AFFILIATE_TERMS.PAYOUT_CURRENCY,
        style: "currency",
        trailingZeroDisplay: "stripIfInteger",
      }).format(AFFILIATE_TERMS.MINIMUM_PAYOUT),
      AFFILIATE_TERMS.PAYOUT_CURRENCY,
      AFFILIATE_PORTAL_URL,
      englishList(AFFONSO.REFERRAL_PARAMS),
    ])
  })

  it.each(["en-US", "de-DE", "ja-JP"] as const)("prints the minimum payout in the payout currency, formatted for %s", (locale) => {
    renderInLocale({ children: <RepositoryFact name="affiliateMinimumPayout" unit="payout" />, locale })

    expect(screen.getByTestId("fact").textContent).toBe(
      new Intl.NumberFormat(locale, {
        currency: AFFILIATE_TERMS.PAYOUT_CURRENCY,
        style: "currency",
        trailingZeroDisplay: "stripIfInteger",
      }).format(AFFILIATE_TERMS.MINIMUM_PAYOUT),
    )
  })
})

describe("course platform access", () => {
  it("prints whether Complete's access to each course platform is available or arriving, from the code", () => {
    renderInLocale({
      children: (
        <ul>
          <li>
            <RepositoryFact name="reactprojectsAccess" />
          </li>
          <li>
            <RepositoryFact name="angularprojectsAccess" />
          </li>
        </ul>
      ),
      locale: "en-US",
    })

    expect(listItems()).toEqual([REACTPROJECTS_ACCESS, ANGULARPROJECTS_ACCESS])
  })
})

describe("RepositoryFact navigation timings", () => {
  it("prints how long a navigation waits before its skeleton, how long the skeleton stays and how long the header waits to preload where the browser cannot report idle, in milliseconds", () => {
    renderInLocale({
      children: (
        <ul>
          <li>
            <RepositoryFact name="navigationPendingMs" unit="millisecond" />
          </li>
          <li>
            <RepositoryFact name="navigationPendingMinMs" unit="millisecond" />
          </li>
          <li>
            <RepositoryFact name="idleFallbackDelayMs" unit="millisecond" />
          </li>
        </ul>
      ),
      locale: "en-US",
    })

    expect(listItems()).toEqual(
      [NAVIGATION_PENDING_MS, NAVIGATION_PENDING_MIN_MS, IDLE_FALLBACK_DELAY_MS].map((milliseconds) =>
        new Intl.NumberFormat("en-US", { style: "unit", unit: "millisecond", unitDisplay: "short" }).format(milliseconds),
      ),
    )
  })

  it("prints the interactions that start the header's preloads", () => {
    renderInLocale({ children: <RepositoryFact name="preloadInteractionEvents" />, locale: "en-US" })

    expect(screen.getByTestId("fact")).toHaveTextContent(new Intl.ListFormat("en-US").format(PRELOAD_INTERACTION_EVENTS))
  })
})
