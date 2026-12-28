import { eq } from "drizzle-orm"
import { describe, expect, it } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { AUTH_ROWS } from "~/src/integrations/drizzle-orm/__test__/auth.rows"
import { LICENSE_ROWS } from "~/src/integrations/drizzle-orm/__test__/license.rows"
import { NEWSLETTER_ROWS } from "~/src/integrations/drizzle-orm/__test__/newsletter.rows"
import { POLAR_ROWS } from "~/src/integrations/drizzle-orm/__test__/polar.rows"
import { PRODUCTS_ROWS } from "~/src/integrations/drizzle-orm/__test__/products.rows"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { session, user } from "~/src/integrations/drizzle-orm/drizzle.schemas"

import { TIME } from "~/src/modules/_core/constants/time"
import type { Testing } from "~/src/modules/_core/types/testing"

describe("the migrated database", () => {
  it("round-trips default dates and booleans through the migrated D1 schema", async () => {
    const before = Math.floor(Date.now() / TIME.MILLISECONDS_PER_SECOND) * TIME.MILLISECONDS_PER_SECOND
    const userId = "schema-user"
    const [owner] = await db.insert(user).values({ email: "schema@example.test", id: userId, name: "Ada" }).returning()

    expect(owner?.emailVerified).toBe(false)
    expect(owner?.role).toBe(AUTH.DEFAULT_ROLE)

    const expiresAt = new Date(Date.now() + TIME.MILLISECONDS_PER_MINUTE)
    const tables: readonly Testing["tableRows"][] = [...AUTH_ROWS, ...LICENSE_ROWS, ...NEWSLETTER_ROWS, ...POLAR_ROWS, ...PRODUCTS_ROWS]
    const results = await Promise.all(tables.flatMap((table) => table.insert({ expiresAt, userId })))
    for (const rows of [[owner], ...results]) {
      const [row] = rows

      expect(row?.createdAt).toBeInstanceOf(Date)
      expect(row?.updatedAt).toBeInstanceOf(Date)
      expect(row?.createdAt.getTime()).toBeGreaterThanOrEqual(before)
      expect(row?.updatedAt.getTime()).toBeLessThanOrEqual(Date.now())
    }

    const [storedSession] = await db.select().from(session).where(eq(session.userId, userId))

    expect(storedSession?.expiresAt).toStrictEqual(expiresAt)

    await db.delete(user).where(eq(user.id, userId))
    await Array.fromAsync(
      tables.map((table) => table.owned).filter((read) => typeof read === "function"),
      (owned) => expect(owned(userId)).resolves.toStrictEqual([]),
    )
  })
})
