import { eq } from "drizzle-orm"
import { describe, expect, it } from "vite-plus/test"

import { openBrowser } from "~/src/integrations/better-auth/__test__/fixtures/auth.browser.fixture"
import { signUpAndVerify, signedInAdmin } from "~/src/integrations/better-auth/__test__/fixtures/auth.harness"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { subscriptionRow } from "~/src/modules/subscription/__test__/fixtures/subscription"
import { subscription } from "~/src/modules/subscription/subscription.schema"
import { deleteUserMutation } from "~/src/modules/user/use-cases/delete-user"
import { user } from "~/src/modules/user/user.schema"

import { executeMutation } from "~/src/lib/testing/lib/query"

const FOREIGN_KEY_VIOLATION = "FOREIGN KEY constraint failed"

const storedSubscriptions = (id: string) => db.select().from(subscription).where(eq(subscription.id, id))

describe("subscription table in D1", () => {
  it("keeps a subscription, without its account, when an admin deletes the account", async () => {
    const admin = await signedInAdmin()
    const subscriber = await signUpAndVerify()
    const row = subscriptionRow({ userId: subscriber.userId })
    const [started] = await db.insert(subscription).values(row).returning()
    openBrowser(admin.headers)

    await expect(executeMutation({ options: deleteUserMutation, variables: { userId: subscriber.userId } })).resolves.toStrictEqual({
      success: true,
    })

    await expect(db.select().from(user).where(eq(user.id, subscriber.userId))).resolves.toStrictEqual([])
    await expect(storedSubscriptions(row.id)).resolves.toStrictEqual([{ ...started, userId: null }])
  })

  it("stores a subscription of a customer who has no account", async () => {
    const row = subscriptionRow()

    await db.insert(subscription).values(row)

    await expect(storedSubscriptions(row.id)).resolves.toMatchObject([{ id: row.id, userId: null }])
  })

  it("refuses a subscription linked to an account that does not exist", async () => {
    const row = subscriptionRow({ userId: crypto.randomUUID() })

    await expect(db.insert(subscription).values(row)).rejects.toHaveProperty(
      "cause.message",
      expect.stringContaining(FOREIGN_KEY_VIOLATION),
    )
    await expect(storedSubscriptions(row.id)).resolves.toStrictEqual([])
  })
})
