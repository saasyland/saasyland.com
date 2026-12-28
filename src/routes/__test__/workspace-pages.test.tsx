import { describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { testTranslator } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { testingZodSchemas } from "~/src/modules/_core/zod/testing"

import { buildTitle } from "~/src/lib/seo/seo"
import { leafMatch, openPage } from "~/src/lib/testing/lib/page"

import { getRouter } from "~/src/router"

vi.mock(import("virtual:content-indexes"), () => ({ loadBlogIndex: () => Promise.resolve([]) }))

const PAGES = Object.values(getRouter().routesByPath)
  .flatMap((route) => testingZodSchemas.workspaceRoute.safeParse(route).data ?? [])
  .map(({ options, to }) => ({ namespace: options.staticData.namespace, path: to }))

describe("the pages of the workspace", () => {
  it.each(PAGES)("opens $path before the first record exists, titled from its messages", async ({ namespace, path }) => {
    const router = await openPage({ account: { role: AUTH.ROLE.ADMIN }, path })
    const page = leafMatch(router)
    const title = testTranslator({ locale: I18N.SUPPORTED_LOCALE.EN_US, namespace })("metadata.title")

    expect(page.status).toBe("success")
    expect(page.meta).toContainEqual({ title: buildTitle({ locale: I18N.SUPPORTED_LOCALE.EN_US, title }) })
    expect(page.meta).toContainEqual(expect.objectContaining({ name: "description" }))
  })
})
