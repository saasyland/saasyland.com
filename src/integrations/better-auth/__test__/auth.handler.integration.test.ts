import { eq, sql } from "drizzle-orm"
import type { SQLiteTable } from "drizzle-orm/sqlite-core"
import { inspect } from "node:util"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { present } from "~/src/platform/testing/lib/present"

import {
  AUTH_TEST_PASSWORD,
  browserRequest,
  createTestAccount,
  postJson,
  signUpAndVerify,
} from "~/src/integrations/better-auth/__test__/fixtures/auth.harness"
import { handleAuthRequest } from "~/src/integrations/better-auth/auth.handler"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { session } from "~/src/modules/session/session.schema"
import { user } from "~/src/modules/user/user.schema"

import { ROUTES } from "~/src/routes"

const MOVED_TABLE = sql.identifier("moved_table")

const answerWithoutTable = async ({ request, table }: { readonly request: Request; readonly table: SQLiteTable }): Promise<Response> => {
  await db.run(sql`alter table ${table} rename to ${MOVED_TABLE}`)
  await using cleanUp = new AsyncDisposableStack()
  cleanUp.defer(async () => {
    await db.run(sql`alter table ${MOVED_TABLE} rename to ${table}`)
  })

  return await handleAuthRequest({ request })
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe("the Better Auth log", () => {
  it("names a failed query and its cause, and none of the values it was sent with", async () => {
    const { headers, userId } = await signUpAndVerify()
    const { token } = present(await db.query.session.findFirst({ where: eq(session.userId, userId) }))
    const logged = vi.spyOn(console, "error").mockReturnValue()

    const response = await answerWithoutTable({
      request: browserRequest({ init: { headers }, pathname: `${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.GET_SESSION}` }),
      table: session,
    })

    expect(response.status).toBe(HTTP_STATUS.INTERNAL_SERVER_ERROR)

    const lines = inspect(logged.mock.calls, { depth: null })

    expect(lines).toContain("no such table: session")
    expect(lines).toContain('from "session"')
    expect(lines).not.toContain(token)
  })

  it("answers 500 without a word about a failure that Better Auth does not expect, and logs it without the values", async () => {
    const { email } = createTestAccount()
    const logged = vi.spyOn(console, "error").mockReturnValue()

    const response = await answerWithoutTable({
      request: postJson({
        body: { email, password: AUTH_TEST_PASSWORD },
        pathname: `${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.SIGN_IN_EMAIL}`,
      }),
      table: user,
    })

    expect(response.status).toBe(HTTP_STATUS.INTERNAL_SERVER_ERROR)
    await expect(response.text()).resolves.toBe("")

    const lines = inspect(logged.mock.calls, { depth: null })

    expect(lines).toContain("no such table: user")
    expect(lines).toContain('from "user"')
    expect(lines).not.toContain(email)
  })
})
