import { globSync, readFileSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"

const TEST_FILES = globSync("src/**/*.test.{ts,tsx}", { exclude: ["src/__test__/database-mocks.test.ts"] })
const DATABASE_MOCK = /vi\s*\.\s*(?:do)?mock\(\s*(?:import\(\s*)?["'][^"']*drizzle\.database["']/iu

describe("database mocks", () => {
  it.each([
    'vi.mock("~/src/integrations/drizzle-orm/drizzle.database", () => ({ db: {} }))',
    'vi.mock(import("~/src/integrations/drizzle-orm/drizzle.database"), () => ({ db: {} }))',
    'vi.doMock(\n  import("~/src/integrations/drizzle-orm/drizzle.database"),\n  () => ({}),\n)',
  ])("finds a test that replaces the database: %s", (source) => {
    expect(DATABASE_MOCK.test(source)).toBe(true)
  })

  it.each([
    'import { db } from "~/src/integrations/drizzle-orm/drizzle.database"',
    'vi.spyOn(db, "batch").mockRejectedValueOnce(new Error("offline"))',
  ])("passes a test that runs on the in-memory D1, also when it fails one call: %s", (source) => {
    expect(DATABASE_MOCK.test(source)).toBe(false)
  })

  it("lets every test run its queries on the in-memory D1, where a wrong statement fails", () => {
    expect(TEST_FILES.filter((file) => DATABASE_MOCK.test(readFileSync(file, "utf8")))).toStrictEqual([])
  })
})
