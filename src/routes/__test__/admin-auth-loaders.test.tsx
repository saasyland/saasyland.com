import { beforeEach, describe, expect, it } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { auditLogPageQuery } from "~/src/modules/audit-log/use-cases/get-audit-log"
import { invitationsQuery } from "~/src/modules/invitation/use-cases/list-invitations"
import { userSessionsQuery } from "~/src/modules/session/use-cases/list-user-sessions"
import { userQuery } from "~/src/modules/user/use-cases/get-user"
import { usersPageQuery } from "~/src/modules/user/use-cases/get-users"
import { user } from "~/src/modules/user/user.schema"

import { buildTitle } from "~/src/lib/seo/seo"
import { leafMatch, openPage } from "~/src/lib/testing/lib/page"

import { ROUTES } from "~/src/routes"

const GRACE = { email: "grace@example.test", id: "grace", name: "Grace Hopper", role: AUTH.ROLE.CUSTOMER }

beforeEach(async () => {
  await db.delete(user)
})

describe("admin user loaders", () => {
  it("reads the first page of the users", async () => {
    const router = await openPage({ account: { role: AUTH.ROLE.ADMIN }, path: ROUTES.ADMIN.USERS.ALL })

    expect(router.options.context.queryClient.getQueryData(usersPageQuery().queryKey)).toMatchObject({
      pendingVerification: 0,
      rows: [],
      total: 0,
    })
  })

  it("reads the open invitations", async () => {
    const router = await openPage({ account: { role: AUTH.ROLE.ADMIN }, path: ROUTES.ADMIN.USERS.INVITATIONS })

    expect(router.options.context.queryClient.getQueryData(invitationsQuery.queryKey)).toStrictEqual([])
  })

  it("reads the first page of the audit log", async () => {
    const router = await openPage({ account: { role: AUTH.ROLE.ADMIN }, path: ROUTES.ADMIN.USERS.AUDIT_LOG })

    expect(router.options.context.queryClient.getQueryData(auditLogPageQuery().queryKey)).toMatchObject({ rows: [], total: 0 })
  })

  it("titles a user's profile after them and reads their account and sessions", async () => {
    await db.insert(user).values(GRACE)

    const router = await openPage({ account: { role: AUTH.ROLE.ADMIN }, path: `${ROUTES.ADMIN.USERS.INDEX}/${GRACE.id}` })
    const { queryClient } = router.options.context

    expect(leafMatch(router).meta).toContainEqual({ title: buildTitle({ locale: I18N.DEFAULT_LOCALE, title: GRACE.name }) })
    expect(queryClient.getQueryData(userQuery({ userId: GRACE.id }).queryKey)).toHaveProperty("name", GRACE.name)
    expect(queryClient.getQueryData(userSessionsQuery({ userId: GRACE.id }).queryKey)).toStrictEqual([])
  })

  it("answers a profile of a user who does not exist with not found", async () => {
    const router = await openPage({ account: { role: AUTH.ROLE.ADMIN }, path: `${ROUTES.ADMIN.USERS.INDEX}/missing` })

    expect(router.state.matches.map(({ status }) => status)).toContain("notFound")
  })
})
