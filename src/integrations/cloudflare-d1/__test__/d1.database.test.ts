import { eq, inArray, sql } from "drizzle-orm"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"
import * as zod from "zod"

import { D1_BATCH_MAX_BYTES } from "~/src/integrations/cloudflare-d1/d1.constants"
import { d1Database } from "~/src/integrations/cloudflare-d1/d1.database"
import { databaseId } from "~/src/integrations/cloudflare-workers/workers.config"
import { LOCAL_STATE_ARGUMENTS } from "~/src/integrations/cloudflare-workers/workers.constants"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"
import { course } from "~/src/modules/course/course.schema"
import { user } from "~/src/modules/user/user.schema"

import { EXECUTABLE_VARIABLE } from "~/src/lib/programs/executables"
import { createFakeExecutable } from "~/src/lib/testing/lib/fake-executable"

const CREATED_AT = new Date("2026-12-01T10:00:00.000Z")
const HALF_BATCH = "x".repeat(D1_BATCH_MAX_BYTES / 2)

const statementSchema = zod.object({ sql: zod.string() }).transform((statement) => statement.sql)
const batchSchema = zod
  .string()
  .transform((json): unknown => JSON.parse(json))
  .pipe(zod.array(statementSchema))

const useCf = (rows: readonly unknown[][]) => {
  const cf = createFakeExecutable({
    name: "vp",
    source: `const batch = JSON.parse(args[args.indexOf("--batch") + 1])
process.stdout.write(JSON.stringify(batch.map(() => ({ results: { columns: [], rows: ${JSON.stringify(rows)} } }))))`,
  })
  vi.stubEnv(EXECUTABLE_VARIABLE.VP, cf.path)

  return { ...cf, batches: () => cf.calls().map((args) => batchSchema.parse(args[args.indexOf("--batch") + 1])) }
}

afterEach(() => {
  vi.unstubAllEnvs()
})

describe("d1Database", () => {
  it("sends a query to the environment's database through cf d1 raw and answers with the rows as Drizzle types them", async () => {
    const cf = useCf([["user-1", 1, CREATED_AT.getTime()]])

    await expect(
      d1Database(ENVIRONMENT.TEST)
        .select({ id: user.id, isVerified: user.emailVerified, joined: user.createdAt })
        .from(user)
        .where(inArray(user.email, ["a'b", "c"])),
    ).resolves.toStrictEqual([{ id: "user-1", isVerified: true, joined: CREATED_AT }])
    expect(cf.calls()).toStrictEqual([
      [
        "exec",
        "cf",
        "d1",
        "raw",
        databaseId(ENVIRONMENT.TEST),
        "--batch",
        JSON.stringify([{ sql: `select "id", "email_verified", "created_at" from "user" where "user"."email" in ('a''b', 'c')` }]),
        ...LOCAL_STATE_ARGUMENTS[ENVIRONMENT.TEST],
      ],
    ])
  })

  it("writes numbers and nulls as SQL literals", async () => {
    const cf = useCf([])

    await d1Database(ENVIRONMENT.TEST).update(course).set({ cover: null, position: 2, updatedAt: CREATED_AT }).where(eq(course.id, "c-1"))

    expect(cf.batches()).toStrictEqual([
      [`update "course" set "cover" = null, "position" = 2, "updated_at" = ${CREATED_AT.getTime()} where "course"."id" = 'c-1'`],
    ])
  })

  it("packs a batch in order into calls that each stay within the size D1 accepts, and answers for every query", async () => {
    const cf = useCf([["user-1"]])
    const database = d1Database(ENVIRONMENT.TEST)
    const byName = (name: string) => database.select({ id: user.id }).from(user).where(eq(user.name, name))

    await expect(database.batch([byName(HALF_BATCH), byName(HALF_BATCH), byName("c")])).resolves.toStrictEqual([
      [{ id: "user-1" }],
      [{ id: "user-1" }],
      [{ id: "user-1" }],
    ])

    const sizes = cf.batches().map((statements) => statements.length)

    expect(sizes).toStrictEqual([1, 2])
  })

  it("refuses a value that D1 cannot take as a literal", async () => {
    const cf = useCf([])

    await expect(d1Database(ENVIRONMENT.TEST).run(sql`select ${new Uint8Array([1])}`)).rejects.toHaveProperty(
      "cause",
      expect.any(zod.ZodError),
    )
    expect(cf.calls()).toStrictEqual([])
  })
})
