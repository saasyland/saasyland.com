import { notFound } from "@tanstack/react-router"
import { describe, expect, it } from "vite-plus/test"

import { ROBOTS } from "~/src/modules/_core/constants/seo"

import { notFoundHead, recordHead } from "~/src/lib/seo/not-found"
import { buildPageHead, buildTitle } from "~/src/lib/seo/seo"

import enNotFoundMessages from "~/messages/en-US/errors.not-found.json"
import plNotFoundMessages from "~/messages/pl-PL/errors.not-found.json"
import { ROUTES } from "~/src/routes"

describe("notFoundHead", () => {
  it("titles the page in the visitor's locale and keeps it out of search results", async () => {
    await expect(notFoundHead("pl-PL")).resolves.toStrictEqual({
      meta: [
        { title: buildTitle({ locale: "pl-PL", title: plNotFoundMessages.metadata.title }) },
        { content: plNotFoundMessages.metadata.description, name: "description" },
        { content: ROBOTS.NOINDEX, name: "robots" },
      ],
    })
  })
})

describe("recordHead", () => {
  const head = recordHead(ROUTES.ADMIN.USERS.INDEX)
  const RECORD = { locale: "pl-PL", pathname: `${ROUTES.ADMIN.USERS.INDEX}/ada`, title: "Ada Lovelace" } as const

  it("titles a record's page after the record", async () => {
    await expect(head({ loaderData: RECORD, match: { error: undefined } })).resolves.toStrictEqual(buildPageHead(RECORD))
  })

  it("points at the list until the record has loaded", async () => {
    await expect(head({ match: { error: undefined } })).resolves.toStrictEqual(buildPageHead({ pathname: ROUTES.ADMIN.USERS.INDEX }))
  })

  it("titles a record that does not exist as a page that was not found, and keeps it out of search results", async () => {
    await expect(head({ match: { error: notFound() } })).resolves.toStrictEqual({
      meta: [
        { title: buildTitle({ locale: "en-US", title: enNotFoundMessages.metadata.title }) },
        { content: enNotFoundMessages.metadata.description, name: "description" },
        { content: ROBOTS.NOINDEX, name: "robots" },
      ],
    })
  })
})
