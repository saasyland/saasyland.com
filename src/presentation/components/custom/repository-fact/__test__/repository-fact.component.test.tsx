import { type ReactNode, Suspense } from "react"

import { API_BASE_PATH, API_ENDPOINT, API_ERROR_STATUS, API_LIMIT, RATE_LIMIT as API_RATE_LIMIT } from "@saasyland/stack/api"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, render, screen } from "@testing-library/react"
import { adminAc } from "better-auth/plugins/admin/access"
import { IntlProvider } from "use-intl/react"
import { describe, expect, it } from "vite-plus/test"

import { AFFONSO } from "~/src/integrations/affonso/affonso.constants"
import { APP_STATEMENTS } from "~/src/integrations/better-auth/auth.access"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { R2 } from "~/src/integrations/cloudflare-r2/r2.constants"
import { appHostsForMode } from "~/src/integrations/cloudflare-workers/workers.hosts"
import { QUERY } from "~/src/integrations/tanstack-query/query.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { CLI } from "~/src/modules/_core/constants/cli"
import { COURSE_PLATFORMS } from "~/src/modules/_core/constants/course-platforms"
import { DEPLOY_SECRETS } from "~/src/modules/_core/constants/deploy-secrets"
import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"
import { FORMS_OF_ADDRESS } from "~/src/modules/_core/constants/forms-of-address"
import { GIT_HOOKS } from "~/src/modules/_core/constants/git-hooks"
import { HTTP } from "~/src/modules/_core/constants/http"
import { LIVE_SITE } from "~/src/modules/_core/constants/live-site"
import { LIVE_SITE_CHECKS } from "~/src/modules/_core/constants/live-site-checks"
import { LOCAL_SERVER } from "~/src/modules/_core/constants/local-server"
import { PAGE_TRANSITIONS } from "~/src/modules/_core/constants/page-transitions"
import { PRELOAD } from "~/src/modules/_core/constants/preload"
import { REFUND_TERMS } from "~/src/modules/_core/constants/refund-terms"
import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"
import { SCHEDULE } from "~/src/modules/_core/constants/schedule"
import { STAR_COUNT } from "~/src/modules/_core/constants/star-count"
import { STATIC_FILES } from "~/src/modules/_core/constants/static-files"
import { TIME } from "~/src/modules/_core/constants/time"
import { TRANSLATIONS } from "~/src/modules/_core/constants/translations"
import { withUtf8Charset } from "~/src/modules/_core/utils/content-type"
import { LICENSE } from "~/src/modules/license/license.constants"
import { RATE_LIMIT } from "~/src/modules/rate-limit/rate-limit.constants"
import { VIDEO } from "~/src/modules/video/video.constants"

import { polishGlossary } from "~/src/lib/translations/glossary-terms"

import { tableRows } from "~/src/presentation/components/custom/repository-fact/__test__/fixtures/repository-table"
import { RepositoryFact } from "~/src/presentation/components/custom/repository-fact/repository-fact"
import { RepositoryTable } from "~/src/presentation/components/custom/repository-fact/repository-table"

import { TEST_ACCOUNTS } from "~/e2e/data/accounts"
import { TEST_COURSE_LICENSE, TEST_LICENSE, TEST_LICENSED_ACCOUNT } from "~/e2e/data/licenses"
import { ROUTES } from "~/src/routes"

const renderInLocale = ({ children, locale }: { readonly children: ReactNode; readonly locale: I18n["locale"] }) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <IntlProvider locale={locale} messages={{}} timeZone={I18N.DEFAULT_TIMEZONE}>
        <div data-testid="fact">{children}</div>
      </IntlProvider>
    </QueryClientProvider>,
  )

const inUnit = ({ unit, value }: { readonly unit: string; readonly value: number }): string =>
  new Intl.NumberFormat(I18N.SUPPORTED_LOCALE.EN_US, { style: "unit", unit, unitDisplay: "long" }).format(value)

const englishList = (words: readonly string[]): string => new Intl.ListFormat(I18N.SUPPORTED_LOCALE.EN_US).format(words)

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
        locale: I18N.SUPPORTED_LOCALE.EN_US,
      })
      await import("~/.source/repository-facts/glossary")
    })

    expect(screen.getByTestId("fact")).toHaveTextContent(englishList(polishGlossary.contextTerms))
  })
})

describe(RepositoryFact, () => {
  it.each([I18N.SUPPORTED_LOCALE.EN_US, I18N.SUPPORTED_LOCALE.DE_DE] as const)(
    "prints a measured repository count formatted for %s",
    (locale) => {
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
    },
  )

  it.each([I18N.SUPPORTED_LOCALE.EN_US, I18N.SUPPORTED_LOCALE.PL_PL, I18N.SUPPORTED_LOCALE.JA_JP] as const)(
    "prints a duration in the unit the page names for %s",
    (locale) => {
      renderInLocale({ children: <RepositoryFact name="signedMediaHours" unit="hour" />, locale })

      expect(screen.getByTestId("fact")).toHaveTextContent(
        new Intl.NumberFormat(locale, { style: "unit", unit: "hour", unitDisplay: "long" }).format(
          VIDEO.PLAYBACK.TTL_SECONDS / TIME.SECONDS_PER_HOUR,
        ),
      )
    },
  )

  it("prints a percentage with the locale's percent sign", () => {
    renderInLocale({ children: <RepositoryFact name="coverageThreshold" unit="percent" />, locale: I18N.SUPPORTED_LOCALE.FR_FR })

    expect(screen.getByTestId("fact").textContent).toBe(
      new Intl.NumberFormat(I18N.SUPPORTED_LOCALE.FR_FR, { style: "unit", unit: "percent" }).format(REPOSITORY_FACTS.coverageThreshold),
    )
  })

  it("prints a text fact as code", () => {
    renderInLocale({ children: <RepositoryFact name="nodeVersion" />, locale: I18N.SUPPORTED_LOCALE.EN_US })

    expect(screen.getByText(REPOSITORY_FACTS.nodeVersion).tagName).toBe("CODE")
  })

  it("prints the content type that every HTML page is sent with, charset included", () => {
    renderInLocale({ children: <RepositoryFact name="htmlContentType" />, locale: I18N.SUPPORTED_LOCALE.EN_US })

    expect(screen.getByTestId("fact")).toHaveTextContent(withUtf8Charset(HTTP.CONTENT_TYPE.HTML))
  })

  it.each([I18N.SUPPORTED_LOCALE.EN_US, I18N.SUPPORTED_LOCALE.JA_JP] as const)("prints a list fact as a %s list of code", (locale) => {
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
      locale: I18N.SUPPORTED_LOCALE.EN_US,
    })

    expect(listItems()).toStrictEqual([
      ...[QUERY.STALE_TIME_MS, QUERY.GC_TIME_MS].map((milliseconds) =>
        new Intl.NumberFormat(I18N.SUPPORTED_LOCALE.EN_US, { style: "unit", unit: "minute", unitDisplay: "long" }).format(
          milliseconds / TIME.MILLISECONDS_PER_MINUTE,
        ),
      ),
      new Intl.NumberFormat(I18N.SUPPORTED_LOCALE.EN_US, { style: "unit", unit: "millisecond", unitDisplay: "short" }).format(
        QUERY.ROUTER_PRELOAD_STALE_TIME_MS,
      ),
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
      locale: I18N.SUPPORTED_LOCALE.EN_US,
    })

    expect(listItems()).toStrictEqual([
      inUnit({ unit: "second", value: STAR_COUNT.FETCH_TIMEOUT_MS / TIME.MILLISECONDS_PER_SECOND }),
      inUnit({ unit: "hour", value: SCHEDULE.REFRESH.HOURS }),
      String(LIVE_SITE.RETRY_DELAYS_MS.length),
      inUnit({ unit: "second", value: LIVE_SITE.RETRY_DELAY_MS / TIME.MILLISECONDS_PER_SECOND }),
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
      locale: I18N.SUPPORTED_LOCALE.EN_US,
    })

    expect(listItems()).toStrictEqual([
      String(API_RATE_LIMIT.REQUESTS_PER_ADDRESS),
      String(API_RATE_LIMIT.REQUESTS_PER_LICENSE_KEY),
      new Intl.NumberFormat(I18N.SUPPORTED_LOCALE.EN_US, { style: "unit", unit: "second", unitDisplay: "long" }).format(
        LICENSE.API.RETRY_AFTER_SECONDS,
      ),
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
      locale: I18N.SUPPORTED_LOCALE.EN_US,
    })

    expect(listItems()).toStrictEqual([
      new Intl.ListFormat(I18N.SUPPORTED_LOCALE.EN_US).format(CLI.KEY_LINES.map(({ command }) => command)),
      `${CLI.RELEASE.SPEC} ${CLI.COMMAND.INIT} ${CLI.SCAFFOLD.DIR}`,
    ])
  })

  it("prints the most keys one R2 delete takes, which the cleanup after a delete splits its keys by", () => {
    renderInLocale({ children: <RepositoryFact name="r2DeleteKeysMax" />, locale: I18N.SUPPORTED_LOCALE.EN_US })

    expect(screen.getByTestId("fact")).toHaveTextContent(new Intl.NumberFormat(I18N.SUPPORTED_LOCALE.EN_US).format(R2.DELETE_KEYS_MAX))
  })

  it("prints the per-recipient email limit that the server-only rate limiter applies", () => {
    renderInLocale({ children: <RepositoryFact name="recipientEmailsPerHour" />, locale: I18N.SUPPORTED_LOCALE.EN_US })

    expect(screen.getByTestId("fact")).toHaveTextContent(String(RATE_LIMIT.LIMITS.RECIPIENT_EMAILS.max))
  })
})

describe("email link facts", () => {
  it.each([
    { name: "emailLinkHours", text: "1 hour", unit: "hour" },
    { name: "resendCooldownSeconds", text: "60 seconds", unit: "second" },
    { name: "verificationPollSeconds", text: "5 seconds", unit: "second" },
  ] as const)("prints $name, which the email links and the verify page use, as $text", ({ name, text, unit }) => {
    renderInLocale({ children: <RepositoryFact name={name} unit={unit} />, locale: I18N.SUPPORTED_LOCALE.EN_US })

    expect(screen.getByTestId("fact")).toHaveTextContent(text)
  })
})

describe("cache policy facts", () => {
  it.each([
    { name: "cacheControlHourly", policy: HTTP.CACHE_CONTROL.HOURLY },
    { name: "cacheControlImmutable", policy: HTTP.CACHE_CONTROL.IMMUTABLE },
    { name: "cacheControlNoStore", policy: HTTP.CACHE_CONTROL.NO_STORE },
    { name: "cacheControlPrivate", policy: HTTP.CACHE_CONTROL.PRIVATE },
    { name: "cacheControlPrivateImmutable", policy: HTTP.CACHE_CONTROL.PRIVATE_IMMUTABLE },
    { name: "cacheControlRevalidate", policy: HTTP.CACHE_CONTROL.REVALIDATE },
  ] as const)("prints $name as the header line the responses send, $policy", ({ name, policy }) => {
    renderInLocale({ children: <RepositoryFact name={name} />, locale: I18N.SUPPORTED_LOCALE.EN_US })

    expect(screen.getByTestId("fact")).toHaveTextContent(`${HTTP.HEADER.CACHE_CONTROL}: ${policy}`)
  })
})

describe(RepositoryTable, () => {
  it("prints the application statements under the page's column names", () => {
    renderInLocale({
      children: <RepositoryTable columns={["Resource", "Actions"]} name="appStatements" />,
      locale: I18N.SUPPORTED_LOCALE.EN_US,
    })

    expect(screen.getAllByRole("columnheader").map((header) => header.textContent)).toStrictEqual(["Resource", "Actions"])
    expect(tableRows().slice(1)).toStrictEqual(
      Object.entries(APP_STATEMENTS).map(([resource, actions]) => [
        resource,
        new Intl.ListFormat(I18N.SUPPORTED_LOCALE.EN_US).format(actions),
      ]),
    )
  })

  it("prints the Better Auth statements granted to admins", () => {
    renderInLocale({
      children: <RepositoryTable columns={["Resource", "Actions"]} name="adminStatements" />,
      locale: I18N.SUPPORTED_LOCALE.EN_US,
    })

    expect(tableRows().slice(1)).toStrictEqual(
      Object.entries(adminAc.statements).map(([resource, actions]) => [
        resource,
        new Intl.ListFormat(I18N.SUPPORTED_LOCALE.EN_US).format(actions),
      ]),
    )
  })

  it("prints the commit types with the emoji the commit hook adds", () => {
    renderInLocale({ children: <RepositoryTable columns={["Type", "Emoji"]} name="commitTypes" />, locale: I18N.SUPPORTED_LOCALE.EN_US })

    expect(tableRows().slice(1)).toStrictEqual(Object.entries(GIT_HOOKS.COMMIT_EMOJIS))
  })

  it("prints every CLI licence API endpoint the site serves with its success statuses and error codes", () => {
    renderInLocale({
      children: <RepositoryTable columns={["Request", "Success", "Errors"]} name="cliApiEndpoints" />,
      locale: I18N.SUPPORTED_LOCALE.EN_US,
    })

    expect(screen.getAllByRole("columnheader").map((header) => header.textContent)).toStrictEqual(["Request", "Success", "Errors"])
    expect(tableRows().slice(1)).toStrictEqual(
      LICENSE.API.ENDPOINTS.map((name) => API_ENDPOINT[name]).map(({ errors, method, route, statuses }) => [
        `${method} ${API_BASE_PATH}${route}`,
        new Intl.ListFormat(I18N.SUPPORTED_LOCALE.EN_US).format(statuses.map(String)),
        new Intl.ListFormat(I18N.SUPPORTED_LOCALE.EN_US).format(errors),
      ]),
    )
  })

  it("prints the HTTP status of every error those endpoints answer with, and only those", () => {
    renderInLocale({ children: <RepositoryTable columns={["Code", "Status"]} name="cliApiErrors" />, locale: I18N.SUPPORTED_LOCALE.EN_US })

    const rows = tableRows().slice(1)

    expect(rows).toStrictEqual(
      [...new Set(LICENSE.API.ENDPOINTS.flatMap((name) => API_ENDPOINT[name].errors))].map((code) => [
        code,
        String(API_ERROR_STATUS[code]),
      ]),
    )
  })

  it("prints every seeded account with its role and the tier of its licence", () => {
    renderInLocale({
      children: <RepositoryTable columns={["Email", "Role", "Licence"]} name="seededAccounts" />,
      locale: I18N.SUPPORTED_LOCALE.EN_US,
    })

    expect(tableRows().slice(1)).toStrictEqual([
      ...TEST_ACCOUNTS.map(({ email, role }) => [email, role, ""]),
      [TEST_LICENSED_ACCOUNT.email, TEST_LICENSED_ACCOUNT.role, TEST_LICENSE.tier],
      [TEST_COURSE_LICENSE.user.email, TEST_COURSE_LICENSE.user.role, TEST_COURSE_LICENSE.tier],
    ])
  })

  it("prints the marks that take a no-break space in every locale", () => {
    const columns = ["Locale", "Before", "After"]

    renderInLocale({ children: <RepositoryTable columns={columns} name="noBreakSpaces" />, locale: I18N.SUPPORTED_LOCALE.EN_US })

    expect(tableRows().slice(1)).toStrictEqual(
      I18N.SUPPORTED_LOCALES.map((locale) => [
        locale,
        englishList(TRANSLATIONS.NO_BREAK_SPACES[locale].before),
        englishList(TRANSLATIONS.NO_BREAK_SPACES[locale].after),
      ]),
    )
  })

  it("prints the words that may stand between a package and its version in every locale", () => {
    renderInLocale({
      children: <RepositoryTable columns={["Locale", "Between"]} name="versionConnectors" />,
      locale: I18N.SUPPORTED_LOCALE.EN_US,
    })

    expect(tableRows().slice(1)).toStrictEqual(
      I18N.SUPPORTED_LOCALES.map((locale) => [locale, englishList(TRANSLATIONS.VERSION_CONNECTORS[locale])]),
    )
  })

  it("prints the sentence-final marks of each group of locales that share them", () => {
    const columns = ["Locales", "Statement", "Question", "Exclamation"]

    renderInLocale({ children: <RepositoryTable columns={columns} name="sentenceEndings" />, locale: I18N.SUPPORTED_LOCALE.EN_US })

    expect(tableRows().slice(1)).toStrictEqual([
      [englishList(I18N.SUPPORTED_LOCALES.filter((locale) => locale !== I18N.SUPPORTED_LOCALE.JA_JP)), ".", "?", "!"],
      [I18N.SUPPORTED_LOCALE.JA_JP, "。", "？", "！"],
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

    renderInLocale({ children: <RepositoryTable columns={columns} name="formsOfAddress" />, locale: I18N.SUPPORTED_LOCALE.EN_US })

    expect(screen.getAllByRole("columnheader").map((header) => header.textContent)).toStrictEqual(columns)
    expect(tableRows().slice(1)).toStrictEqual(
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
      locale: I18N.SUPPORTED_LOCALE.EN_US,
    })

    expect(listItems()).toStrictEqual([
      new Intl.NumberFormat(I18N.SUPPORTED_LOCALE.EN_US, { style: "unit", unit: "second", unitDisplay: "long" }).format(
        API_LIMIT.BUNDLE_URL_TTL_SECONDS,
      ),
      `${STATIC_FILES.PATH_PREFIX.BUNDLE}/<expiry>.<signature>/<version>${LICENSE.BUNDLE.ARCHIVE_EXTENSION}`,
      `<version>${LICENSE.BUNDLE.ARCHIVE_EXTENSION}`,
      LICENSE.BUNDLE.CONTENT_TYPE,
      LICENSE.BUNDLE.METADATA.SHA256,
    ])
  })

  it("prints the BUNDLES bucket of every environment from cloudflare.config.ts", async () => {
    const { bucketName } = await import("~/src/integrations/cloudflare-workers/workers.config")
    renderInLocale({
      children: <RepositoryTable columns={["Environment", "Bucket"]} name="cliBundleBuckets" />,
      locale: I18N.SUPPORTED_LOCALE.EN_US,
    })

    const rows = tableRows().slice(1)
    const expected = rows.map(([environment = ""]) => [environment, bucketName({ binding: LICENSE.BUNDLE.BINDING, mode: environment })])

    expect(new Set(rows.map(([environment]) => environment))).toStrictEqual(new Set(Object.values(ENVIRONMENT.NAME)))
    expect(rows).toStrictEqual(expected)
  })
})

describe("OAuth callbacks", () => {
  it("prints the callback paths and URLs of every OAuth provider under the auth routes' base path", () => {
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
        </ul>
      ),
      locale: I18N.SUPPORTED_LOCALE.EN_US,
    })

    const callback = `${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.CALLBACK}`
    const list = new Intl.ListFormat(I18N.SUPPORTED_LOCALE.EN_US)

    expect(listItems()).toStrictEqual([
      `${callback}/<provider>`,
      list.format(AUTH.OAUTH.PROVIDERS.map(({ id }) => `${callback}/${id}`)),
      list.format(AUTH.OAUTH.PROVIDERS.map(({ id }) => `https://<host>${callback}/${id}`)),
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
      locale: I18N.SUPPORTED_LOCALE.EN_US,
    })

    expect(listItems()).toStrictEqual([
      new Intl.ListFormat(I18N.SUPPORTED_LOCALE.EN_US).format(AUTH.OAUTH.PROVIDERS.map(({ id }) => id)),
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
      locale: I18N.SUPPORTED_LOCALE.EN_US,
    })

    expect(listItems()).toStrictEqual([
      englishList(["AUTH_GITHUB_CLIENT_ID", "AUTH_GOOGLE_CLIENT_ID"]),
      englishList(["[…]", "<…>", "{{…}}"]),
      englishList(DEPLOY_SECRETS.PLACEHOLDER.WORDS),
    ])
  })
})

describe("live site checks", () => {
  it("names every path the live site check expects an answer from once, though it starts a sign-in there for each provider", () => {
    renderInLocale({ children: <RepositoryFact name="liveSiteCheckPaths" />, locale: I18N.SUPPORTED_LOCALE.EN_US })

    const paths = LIVE_SITE_CHECKS.filter((check) => !("status" in check)).map(({ path }) => path)
    const printed = [...screen.getByTestId("fact").querySelectorAll("code")].map((code) => code.textContent)

    expect(printed).toStrictEqual([...new Set(paths)])
    expect(printed.length).toBeLessThan(paths.length)
  })

  it("names apart the files that no build writes, which the live site check expects to be missing", () => {
    renderInLocale({ children: <RepositoryFact name="liveSiteMissingFilePaths" />, locale: I18N.SUPPORTED_LOCALE.EN_US })

    const printed = [...screen.getByTestId("fact").querySelectorAll("code")].map((code) => code.textContent)

    expect(printed).toStrictEqual(STATIC_FILES.IMMUTABLE_PATH_PREFIXES.map((prefix) => `${prefix}${LIVE_SITE.MISSING_FILE_NAME}`))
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
      locale: I18N.SUPPORTED_LOCALE.EN_US,
    })

    expect(listItems()).toStrictEqual([
      String(STATIC_FILES.MISSING_FILE_RECOVERY.retries),
      inUnit({ unit: "second", value: STATIC_FILES.MISSING_FILE_RECOVERY.retryDelay / TIME.MILLISECONDS_PER_SECOND }),
    ])
  })
})

describe("local test servers", () => {
  it.each([
    { name: "testServerFirstPort", port: LOCAL_SERVER.TEST_PORTS.FIRST },
    { name: "testServerLastPort", port: LOCAL_SERVER.TEST_PORTS.LAST },
  ] as const)("prints $name as a port, without the digit grouping of a number", ({ name, port }) => {
    renderInLocale({ children: <RepositoryFact name={name} />, locale: I18N.SUPPORTED_LOCALE.EN_US })

    expect(screen.getByTestId("fact")).toContainHTML(`<code>${port}</code>`)
    expect(appHostsForMode(ENVIRONMENT.NAME.TEST)).toContain(`${LOCAL_SERVER.ADDRESS.HOST}:${port}`)
  })
})

describe("licence refund terms", () => {
  it.each([I18N.SUPPORTED_LOCALE.EN_US, I18N.SUPPORTED_LOCALE.DE_DE, I18N.SUPPORTED_LOCALE.UK_UA] as const)(
    "prints the refund period in days for %s, from the refund terms",
    (locale) => {
      renderInLocale({ children: <RepositoryFact name="refundWithdrawalDays" unit="day" />, locale })

      expect(screen.getByTestId("fact")).toHaveTextContent(
        new Intl.NumberFormat(locale, { style: "unit", unit: "day", unitDisplay: "long" }).format(REFUND_TERMS.WITHDRAWAL_DAYS),
      )
    },
  )

  it("prints the days a refund for a withdrawal is due within, from the refund terms", () => {
    renderInLocale({ children: <RepositoryFact name="refundReimbursementDays" unit="day" />, locale: I18N.SUPPORTED_LOCALE.EN_US })

    expect(screen.getByTestId("fact")).toHaveTextContent(`${REFUND_TERMS.REIMBURSEMENT_DAYS} days`)
  })

  it("prints the slug of the checkout's consent field as code", () => {
    renderInLocale({ children: <RepositoryFact name="licenseWithdrawalConsentField" />, locale: I18N.SUPPORTED_LOCALE.EN_US })

    expect(screen.getByText(LICENSE.CHECKOUT_FIELD.WITHDRAWAL_CONSENT).tagName).toBe("CODE")
  })
})

describe("affiliate terms", () => {
  it.each([I18N.SUPPORTED_LOCALE.EN_US, I18N.SUPPORTED_LOCALE.PL_PL] as const)(
    "prints the commission hold in days for %s, from the affiliate terms",
    (locale) => {
      renderInLocale({ children: <RepositoryFact name="affiliateHoldDays" unit="day" />, locale })

      expect(screen.getByTestId("fact")).toHaveTextContent(
        new Intl.NumberFormat(locale, { style: "unit", unit: "day", unitDisplay: "long" }).format(AFFONSO.TERMS.HOLD_DAYS),
      )
    },
  )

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
      locale: I18N.SUPPORTED_LOCALE.EN_US,
    })

    expect(listItems()).toStrictEqual([
      AFFONSO.PROGRAM,
      new Intl.NumberFormat(I18N.SUPPORTED_LOCALE.EN_US, { style: "unit", unit: "percent" }).format(AFFONSO.TERMS.COMMISSION_PERCENT),
      inUnit({ unit: "day", value: AFFONSO.TERMS.COOKIE_DAYS }),
      new Intl.NumberFormat(I18N.SUPPORTED_LOCALE.EN_US, {
        currency: AFFONSO.TERMS.PAYOUT_CURRENCY,
        style: "currency",
        trailingZeroDisplay: "stripIfInteger",
      }).format(AFFONSO.TERMS.MINIMUM_PAYOUT),
      AFFONSO.TERMS.PAYOUT_CURRENCY,
      AFFONSO.PORTAL_URL,
      englishList(AFFONSO.REFERRAL_PARAMS),
    ])
  })

  it.each([I18N.SUPPORTED_LOCALE.EN_US, I18N.SUPPORTED_LOCALE.DE_DE, I18N.SUPPORTED_LOCALE.JA_JP] as const)(
    "prints the minimum payout in the payout currency, formatted for %s",
    (locale) => {
      renderInLocale({ children: <RepositoryFact name="affiliateMinimumPayout" unit="payout" />, locale })

      expect(screen.getByTestId("fact").textContent).toBe(
        new Intl.NumberFormat(locale, {
          currency: AFFONSO.TERMS.PAYOUT_CURRENCY,
          style: "currency",
          trailingZeroDisplay: "stripIfInteger",
        }).format(AFFONSO.TERMS.MINIMUM_PAYOUT),
      )
    },
  )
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
      locale: I18N.SUPPORTED_LOCALE.EN_US,
    })

    expect(listItems()).toStrictEqual([COURSE_PLATFORMS.reactprojectsAccess, COURSE_PLATFORMS.angularprojectsAccess])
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
      locale: I18N.SUPPORTED_LOCALE.EN_US,
    })

    expect(listItems()).toStrictEqual(
      [PAGE_TRANSITIONS.PENDING_MS, PAGE_TRANSITIONS.PENDING_MIN_MS, PRELOAD.IDLE_FALLBACK_DELAY_MS].map((milliseconds) =>
        new Intl.NumberFormat(I18N.SUPPORTED_LOCALE.EN_US, { style: "unit", unit: "millisecond", unitDisplay: "short" }).format(
          milliseconds,
        ),
      ),
    )
  })

  it("prints the interactions that start the header's preloads", () => {
    renderInLocale({ children: <RepositoryFact name="preloadInteractionEvents" />, locale: I18N.SUPPORTED_LOCALE.EN_US })

    expect(screen.getByTestId("fact")).toHaveTextContent(
      new Intl.ListFormat(I18N.SUPPORTED_LOCALE.EN_US).format(PRELOAD.INTERACTION_EVENTS),
    )
  })
})
