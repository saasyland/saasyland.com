import { QueryClient } from "@tanstack/react-query"
import { notFound } from "@tanstack/react-router"
import { getRequest } from "@tanstack/react-start/server"
import { describe, expect, it, vi } from "vite-plus/test"

import { formattedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { SEO } from "~/src/modules/_core/constants/seo"

import { pageHead } from "~/src/lib/seo/page-head"
import { buildPageHead, buildTitle } from "~/src/lib/seo/seo"

import landingMessages from "~/messages/en-US/pages.landing.json"
import notFoundMessages from "~/messages/pl-PL/errors.not-found.json"
import { ROUTES } from "~/src/routes"

const VALUES = { coverageThreshold: 100, languages: 9 }

const HOME = {
  context: { queryClient: new QueryClient() },
  error: undefined,
  loaderData: { metadata: { values: VALUES } },
  pathname: ROUTES.HOME,
  staticData: { namespace: NAMESPACES.PAGES.LANDING.INDEX },
  status: "success",
} as const

const { metadata } = landingMessages

const DESCRIPTION = formattedText({ message: metadata.description, values: VALUES })

describe(pageHead, () => {
  it("titles and describes a page with the texts of its namespace, filled with the values its loader measured", async () => {
    await expect(pageHead({ match: HOME })).resolves.toStrictEqual(
      buildPageHead({ description: DESCRIPTION, pathname: ROUTES.HOME, title: metadata.title }),
    )
  })

  it("lets the loader replace a text", async () => {
    const title = "A preview of the kit"
    const match = { ...HOME, loaderData: { metadata: { title, values: VALUES } } }

    await expect(pageHead({ match })).resolves.toStrictEqual(buildPageHead({ description: DESCRIPTION, pathname: ROUTES.HOME, title }))
  })

  it("titles a page without texts of its own after the record its loader found, at the address without its last slash", async () => {
    const record = { ...HOME, loaderData: { metadata: { title: "Ada Lovelace" } }, pathname: "/admin/users/ada/", staticData: {} }

    await expect(pageHead({ match: record })).resolves.toStrictEqual(buildPageHead({ pathname: "/admin/users/ada", title: "Ada Lovelace" }))
  })

  it("names the site alone on a page that failed to load, whose texts can need what its loader reads, and keeps it out of search results", async () => {
    const failed = {
      ...HOME,
      error: new Error("Connection failed"),
      status: "error",
    } as const

    await expect(pageHead({ match: failed })).resolves.toStrictEqual(buildPageHead({ isNoindex: true, pathname: ROUTES.HOME }))
  })

  it("titles a page that was not found in the visitor's language and keeps it out of search results", async () => {
    vi.mocked(getRequest).mockReturnValue(new Request("http://127.0.0.1:3000/pl-PL"))

    await expect(pageHead({ match: { ...HOME, error: notFound(), status: "notFound" } })).resolves.toStrictEqual({
      meta: [
        { title: buildTitle({ locale: I18N.SUPPORTED_LOCALE.PL_PL, title: notFoundMessages.metadata.title }) },
        { content: notFoundMessages.metadata.description, name: "description" },
        { content: SEO.ROBOTS.NOINDEX, name: "robots" },
      ],
    })
  })
})
