import { and, eq, ne } from "drizzle-orm"
import { describe, expect, it } from "vite-plus/test"

import { postJson, signUpAndVerify, signedInAdmin } from "~/src/integrations/better-auth/__test__/fixtures/auth.harness"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { HTTP } from "~/src/modules/_core/constants/http"
import { session } from "~/src/modules/session/session.schema"
import { user } from "~/src/modules/user/user.schema"
import type { User } from "~/src/modules/user/user.types"

import { present } from "~/src/lib/testing/lib/present"

import { ROUTES } from "~/src/routes"

type Admin = Pick<Awaited<ReturnType<typeof signedInAdmin>>, "cookie" | "userId">

const WAYS = [
  { body: {}, ownAccount: HTTP.STATUS.BAD_REQUEST, path: ROUTES.API.AUTH.ADMIN_REMOVE_USER },
  { body: {}, ownAccount: HTTP.STATUS.BAD_REQUEST, path: ROUTES.API.AUTH.ADMIN_BAN_USER },
  { body: { role: AUTH.ROLE.CUSTOMER }, ownAccount: HTTP.STATUS.FORBIDDEN, path: ROUTES.API.AUTH.ADMIN_SET_ROLE },
] as const

const send = ({
  caller,
  target,
  way: { body, path },
}: {
  readonly caller: Pick<Admin, "cookie">
  readonly target: Pick<Admin, "userId">
  readonly way: Pick<(typeof WAYS)[number], "body" | "path">
}): Promise<Response> =>
  auth.handler(
    postJson({ body: { ...body, userId: target.userId }, browser: { cookie: caller.cookie }, pathname: `${ROUTES.API.AUTH.BASE}${path}` }),
  )

const noAdmins = () => db.update(user).set({ role: AUTH.DEFAULT_ROLE }).where(eq(user.role, AUTH.ROLE.ADMIN))

const countAdmins = (): Promise<number> => db.$count(user, and(eq(user.role, AUTH.ROLE.ADMIN), ne(user.banned, true)))

const countSessions = (userId: User["select"]["id"]): Promise<number> => db.$count(session, eq(session.userId, userId))

describe("admins who act on each other in the same instant", () => {
  it.each(WAYS)("keeps one of two admins through $path, and refuses the other as signed out", async (way) => {
    await noAdmins()
    const first = await signedInAdmin()
    const second = await signedInAdmin()

    const responses = await Promise.all([send({ caller: first, target: second, way }), send({ caller: second, target: first, way })])
    const statuses = responses.map(({ status }) => status)

    expect(statuses).toContain(HTTP.STATUS.OK)
    expect(statuses).toContain(HTTP.STATUS.UNAUTHORIZED)
    await expect(countAdmins()).resolves.toBe(1)
  })

  it.each(WAYS)("keeps an admin when three act in a circle through $path", async (way) => {
    await noAdmins()
    const first = await signedInAdmin()
    const second = await signedInAdmin()
    const third = await signedInAdmin()

    await Promise.all([
      send({ caller: first, target: second, way }),
      send({ caller: second, target: third, way }),
      send({ caller: third, target: first, way }),
    ])

    await expect(countAdmins()).resolves.toBeGreaterThan(0)
  })
})

describe("the sessions of an account that an admin acts on", () => {
  it("ends them when an admin loses the role", async () => {
    const caller = await signedInAdmin()
    const target = await signedInAdmin()

    const response = await send({
      caller,
      target,
      way: { body: { role: AUTH.ROLE.CUSTOMER }, path: ROUTES.API.AUTH.ADMIN_SET_ROLE },
    })

    expect(response.status).toBe(HTTP.STATUS.OK)
    await expect(countSessions(target.userId)).resolves.toBe(0)
  })

  it("keeps them when a customer gets another role", async () => {
    const caller = await signedInAdmin()
    const target = await signUpAndVerify()

    const response = await auth.handler(
      postJson({
        body: { role: AUTH.ROLE.EDITOR, userId: target.userId },
        browser: { cookie: caller.cookie },
        pathname: `${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.ADMIN_SET_ROLE}`,
      }),
    )

    expect(response.status).toBe(HTTP.STATUS.OK)
    await expect(countSessions(target.userId)).resolves.toBe(1)
  })

  it.each(WAYS)("keeps them when a customer, a visitor or the admin themselves asks through $path", async (way) => {
    const admin = await signedInAdmin()
    const customer = await signUpAndVerify()
    const cookie = present(customer.headers.get("cookie"))

    const refused = await Promise.all([
      send({ caller: { cookie }, target: admin, way }),
      send({ caller: { cookie: "" }, target: admin, way }),
      send({ caller: admin, target: admin, way }),
    ])

    expect(refused.map(({ status }) => status)).toStrictEqual([HTTP.STATUS.FORBIDDEN, HTTP.STATUS.UNAUTHORIZED, way.ownAccount])
    await expect(countSessions(admin.userId)).resolves.toBe(1)
  })

  it.each([ROUTES.API.AUTH.ADMIN_BAN_USER, ROUTES.API.AUTH.ADMIN_REMOVE_USER])(
    "refuses a request to %s that names no account",
    async (path) => {
      const { cookie } = await signedInAdmin()

      const response = await auth.handler(postJson({ body: {}, browser: { cookie }, pathname: `${ROUTES.API.AUTH.BASE}${path}` }))

      expect(response.status).toBe(HTTP.STATUS.BAD_REQUEST)
      await expect(response.json()).resolves.toMatchObject({ code: ERROR_CODES.VALIDATION_ERROR.code })
    },
  )
})
