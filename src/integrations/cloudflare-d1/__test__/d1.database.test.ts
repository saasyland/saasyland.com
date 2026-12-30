import { eq, inArray, sql } from "drizzle-orm"
import { describe, expect, it, vi } from "vite-plus/test"
import * as zod from "zod"

import { D1 } from "~/src/integrations/cloudflare-d1/d1.constants"
import { d1Database } from "~/src/integrations/cloudflare-d1/d1.database"
import { runCf } from "~/src/integrations/cloudflare-workers/workers.cli"
import { databaseId } from "~/src/integrations/cloudflare-workers/workers.config"

import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import { testingZodSchemas } from "~/src/modules/_core/zod/testing"
import { course } from "~/src/modules/course/course.schema"
import { user } from "~/src/modules/user/user.schema"

const CREATED_AT = new Date("2026-12-01T10:00:00.000Z")
const HALF_BATCH = "x".repeat(D1.BATCH_MAX_BYTES / 2)

vi.mock(import("~/src/integrations/cloudflare-workers/workers.cli"), () => ({ runCf: vi.fn<typeof runCf>() }))

const statementsIn = ([, batch]: readonly string[]) => testingZodSchemas.d1Batch.parse(batch)

const useCf = (rows: readonly (number | string | null)[][]) => {
  const cf = vi.mocked(runCf).mockImplementation(({ options }) => {
    const answers = statementsIn(options).map(() => ({ results: { columns: [], rows } }))

    return Promise.resolve(JSON.stringify(answers))
  })

  return { batches: () => cf.mock.calls.map(([{ options }]) => statementsIn(options)) }
}

describe(d1Database, () => {
  it("sends a query to the environment's database through cf d1 raw and answers with the rows as Drizzle types them", async () => {
    const cf = useCf([["user-1", 1, CREATED_AT.getTime()]])

    await expect(
      d1Database(ENVIRONMENT.NAME.TEST)
        .select({ id: user.id, isVerified: user.emailVerified, joined: user.createdAt })
        .from(user)
        .where(inArray(user.email, ["a'b", "c"])),
    ).resolves.toStrictEqual([{ id: "user-1", isVerified: true, joined: CREATED_AT }])
    expect(runCf).toHaveBeenCalledExactlyOnceWith({
      command: ["d1", "raw", databaseId(ENVIRONMENT.NAME.TEST)],
      environment: ENVIRONMENT.NAME.TEST,
      options: ["--batch", expect.any(String)],
      stdout: PROGRAMS.OUTPUT.CAPTURE,
    })
    expect(cf.batches()).toStrictEqual([[`select "id", "email_verified", "created_at" from "user" where "user"."email" in ('a''b', 'c')`]])
  })

  it("writes numbers and nulls as SQL literals", async () => {
    const cf = useCf([])

    await d1Database(ENVIRONMENT.NAME.TEST)
      .update(course)
      .set({ cover: null, position: 2, updatedAt: CREATED_AT })
      .where(eq(course.id, "c-1"))

    expect(cf.batches()).toStrictEqual([
      [`update "course" set "cover" = null, "position" = 2, "updated_at" = ${CREATED_AT.getTime()} where "course"."id" = 'c-1'`],
    ])
  })

  it("packs a batch in order into calls that each stay within the size D1 accepts, and answers for every query", async () => {
    const cf = useCf([["user-1"]])
    const database = d1Database(ENVIRONMENT.NAME.TEST)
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
    useCf([])

    await expect(d1Database(ENVIRONMENT.NAME.TEST).run(sql`select ${new Uint8Array([1])}`)).rejects.toHaveProperty(
      "cause",
      expect.any(zod.ZodError),
    )
    expect(runCf).not.toHaveBeenCalled()
  })
})
