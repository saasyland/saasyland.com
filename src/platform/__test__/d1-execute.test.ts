import { inArray } from "drizzle-orm"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { databaseId, localStateArguments } from "~/src/platform/cloudflare-config"
import { BATCH_MAX_BYTES, batchesOf, executeD1, inline, rowsOf, sqlBuilder, sqlLiteral } from "~/src/platform/d1-execute"
import { EXECUTABLE_VARIABLE } from "~/src/platform/executables"
import { createFakeExecutable } from "~/src/platform/testing/lib/fake-executable"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"
import { user } from "~/src/modules/user/user.schema"

const COUNT = 3
const HALF_BATCH = "x".repeat(BATCH_MAX_BYTES / 2)

const ANSWERING_CF = `const batch = JSON.parse(args[args.indexOf("--batch") + 1])
process.stdout.write(JSON.stringify(batch.map(({ sql }) => ({ results: { columns: ["sql", "count"], rows: [[sql, ${String(COUNT)}]] } }))))`

afterEach(() => {
  vi.unstubAllEnvs()
})

describe("sqlLiteral", () => {
  it("writes null, numbers and strings as SQL literals, doubling quotes", () => {
    expect(sqlLiteral(null)).toBe("NULL")
    expect(sqlLiteral(COUNT)).toBe("3")
    expect(sqlLiteral("it's")).toBe("'it''s'")
  })

  it("refuses a value D1 cannot take as a literal", () => {
    expect(() => sqlLiteral({ id: 1 })).toThrow("Invalid input")
  })
})

describe("inline", () => {
  it("replaces each parameter of a built query with its literal, in order", () => {
    const query = sqlBuilder
      .select({ id: user.id })
      .from(user)
      .where(inArray(user.email, ["a'b", "c"]))
      .toSQL()

    expect(inline(query)).toBe(`select "id" from "user" where "user"."email" in ('a''b', 'c')`)
    expect(inline({ params: ["x", null, COUNT], sql: "values (?, ?, ?)" })).toBe("values ('x', NULL, 3)")
  })
})

describe("sqlBuilder", () => {
  it("builds queries without a database, so running one returns no rows", async () => {
    await expect(sqlBuilder.select({ id: user.id }).from(user)).resolves.toStrictEqual([])
  })
})

describe("batchesOf", () => {
  it("packs statements in order into batches whose JSON stays within the size D1 accepts", () => {
    expect(batchesOf([])).toStrictEqual([])
    expect(batchesOf(["a", "b"])).toStrictEqual([["a", "b"]])
    expect(batchesOf([HALF_BATCH, HALF_BATCH, "c"])).toStrictEqual([[HALF_BATCH], [HALF_BATCH, "c"]])
  })
})

describe("rowsOf", () => {
  it("turns D1's columns and row arrays into objects", () => {
    expect(
      rowsOf({
        columns: ["id", "name"],
        rows: [
          [1, "a"],
          [2, "b"],
        ],
      }),
    ).toStrictEqual([
      { id: 1, name: "a" },
      { id: 2, name: "b" },
    ])
  })
})

describe("executeD1", () => {
  it("sends the statements to cf d1 raw for the environment's database and returns each statement's rows", async () => {
    const cf = createFakeExecutable({ name: "vp", source: ANSWERING_CF })
    vi.stubEnv(EXECUTABLE_VARIABLE.VP, cf.path)

    await expect(executeD1({ environment: ENVIRONMENT.TEST, statements: ["select 1", "select 2"] })).resolves.toStrictEqual([
      [{ count: COUNT, sql: "select 1" }],
      [{ count: COUNT, sql: "select 2" }],
    ])
    expect(cf.calls()).toStrictEqual([
      [
        "exec",
        "cf",
        "d1",
        "raw",
        databaseId(ENVIRONMENT.TEST),
        "--batch",
        JSON.stringify([{ sql: "select 1" }, { sql: "select 2" }]),
        ...localStateArguments(ENVIRONMENT.TEST),
      ],
    ])
  })

  it("names the database and the sign-in step when cf d1 raw fails", async () => {
    vi.stubEnv(EXECUTABLE_VARIABLE.VP, createFakeExecutable({ name: "vp", source: "process.exit(1)" }).path)

    await expect(executeD1({ environment: ENVIRONMENT.PREVIEW, statements: ["select 1"] })).rejects.toThrow(
      "cf d1 raw failed on the preview database. Run cf auth login with an account that can write to it.",
    )
  })
})
