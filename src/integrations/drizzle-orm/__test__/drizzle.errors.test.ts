import { describe, expect, it } from "vite-plus/test"

import { saveUnique } from "~/src/integrations/drizzle-orm/drizzle.errors"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"

const UNIQUE_FAILURE = new Error("D1_ERROR: UNIQUE constraint failed: course.slug: SQLITE_CONSTRAINT")

describe(saveUnique, () => {
  it("returns what was saved", async () => {
    await expect(saveUnique(() => Promise.resolve({ id: "course-1" }))).resolves.toStrictEqual({ id: "course-1" })
  })

  it("turns a unique constraint failure in the error or any of its causes into a conflict", async () => {
    const wrapped = new Error("Failed query", { cause: new Error("wrapped", { cause: UNIQUE_FAILURE }) })

    await expect(saveUnique(() => Promise.reject(UNIQUE_FAILURE))).rejects.toThrow(ERROR_CODES.CONFLICT.code)
    await expect(saveUnique(() => Promise.reject(wrapped))).rejects.toThrow(ERROR_CODES.CONFLICT.code)
  })

  it("throws any other failure unchanged", async () => {
    const failure = new Error("FOREIGN KEY constraint failed")

    await expect(saveUnique(() => Promise.reject(failure))).rejects.toBe(failure)
  })
})
