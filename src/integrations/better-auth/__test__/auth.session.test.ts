import { globSync, readFileSync } from "node:fs"
import { describe, expect, it, vi } from "vite-plus/test"

import { readAffonsoProgram } from "~/src/integrations/affonso/__test__/fixtures/program"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { readRefreshedStarCount } from "~/src/integrations/github/__test__/fixtures/star-count"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { messagesQuery } from "~/src/integrations/use-intl/i18n.messages"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { INVITATION } from "~/src/modules/invitation/invitation.constants"
import { invitationQuery } from "~/src/modules/invitation/use-cases/get-invitation"

import { comparedPostsQuery } from "~/src/lib/blog/compared-posts"
import { codeUnitOrder } from "~/src/lib/collections/sort-order"
import { landingNotesQuery } from "~/src/lib/landing/landing-notes"
import { executeQuery } from "~/src/lib/testing/lib/query"

const SOURCES = "src/**/*.{ts,tsx}"
const UNSCANNED_SOURCES = /\/__test__\/|^src\/lib\/testing\//u
const PUBLIC_QUERY = "meta: { public: true"

const PUBLIC_QUERIES = {
  "src/integrations/affonso/affonso.program.ts": readAffonsoProgram,
  "src/integrations/github/github.star-query.ts": readRefreshedStarCount,

  "src/integrations/use-intl/i18n.messages.ts": () =>
    executeQuery(messagesQuery({ locale: I18N.DEFAULT_LOCALE, namespace: NAMESPACES.COMMON })),

  "src/lib/blog/compared-posts.ts": () => executeQuery(comparedPostsQuery(I18N.DEFAULT_LOCALE)),
  "src/lib/landing/landing-notes.ts": () => executeQuery(landingNotesQuery(I18N.DEFAULT_LOCALE)),
  "src/modules/invitation/use-cases/get-invitation.ts": () => executeQuery(invitationQuery({ token: "0".repeat(INVITATION.TOKEN_LENGTH) })),
}

vi.mock(import("virtual:content-indexes"), () => ({ loadBlogIndex: () => Promise.resolve([]) }))

describe("queries that keep their data when the signed-in user changes", () => {
  it("are declared only by the queries this suite runs", () => {
    const declaring = globSync(SOURCES)
      .filter((path) => !UNSCANNED_SOURCES.test(path))
      .filter((path) => readFileSync(path, "utf8").includes(PUBLIC_QUERY))
      .toSorted(codeUnitOrder)

    expect(declaring).toStrictEqual(Object.keys(PUBLIC_QUERIES).toSorted(codeUnitOrder))
  })

  it.each(Object.entries(PUBLIC_QUERIES))("%s answers without reading the session", async (_path, run) => {
    const getSession = vi.spyOn(auth.api, "getSession")
    vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json({ stargazers_count: 1 }))

    await run()

    expect(getSession).not.toHaveBeenCalled()
  })
})
