import { env } from "cloudflare:workers"

import { eq } from "drizzle-orm"
import { assert, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { FILE_SIZE } from "~/src/modules/_core/constants/file-size"
import { IDS, USERS, seedCatalogue } from "~/src/modules/course/__test__/fixtures/catalogue"
import { COURSE } from "~/src/modules/course/course.constants"
import { coverFormData, coverObjectKeys } from "~/src/modules/course/course.cover"
import { applyCourseImport, planCourseImport, readCourseDocument } from "~/src/modules/course/course.import"
import { course } from "~/src/modules/course/course.schema"
import type { Course } from "~/src/modules/course/course.types"
import { deleteCoursesMutation } from "~/src/modules/course/use-cases/delete-courses"
import { exportCoursesMutation } from "~/src/modules/course/use-cases/export-courses"
import { removeCourseCoverMutation } from "~/src/modules/course/use-cases/remove-course-cover"
import { uploadCourseCoverMutation } from "~/src/modules/course/use-cases/upload-course-cover"

import { jsonFileText } from "~/src/lib/encoding/json-file"
import { present } from "~/src/lib/testing/lib/present"
import { executeMutation } from "~/src/lib/testing/lib/query"
import { signInAs } from "~/src/lib/testing/lib/session"

const MISSING_ID = "01960000-0000-7000-8000-00000000dead"
const COVER_KEY = /^covers\/01960000-0000-7000-8000-00000000c001\/[\da-f-]{36}\.webp$/u

const image = ({ type = COURSE.COVER.STORED_TYPES.webp, width }: { readonly type?: string; readonly width: number }): File =>
  new File([`cover-${width}`], "blob", { type })

const variants = (type: string = COURSE.COVER.STORED_TYPES.webp) =>
  COURSE.COVER.WIDTHS.map((width) => ({ image: image({ type, width }), width }))

const sized = (file: () => File) => COURSE.COVER.WIDTHS.map((width) => ({ image: file(), width }))

const [SMALLEST] = COURSE.COVER.WIDTHS

const upload = ({
  courseId = IDS.COURSE,
  entries = variants(),
}: {
  readonly courseId?: Course["select"]["id"]
  readonly entries?: { image: File; width: (typeof COURSE.COVER.WIDTHS)[number] }[]
} = {}) => executeMutation({ options: uploadCourseCoverMutation, variables: coverFormData({ courseId, variants: entries }) })

const storedCover = async (courseId: string = IDS.COURSE): Promise<string | null | undefined> => {
  const [row] = await db.select({ cover: course.cover }).from(course).where(eq(course.id, courseId))

  return row?.cover
}

const storedTexts = (cover: string): Promise<(string | null)[]> =>
  Promise.all(
    coverObjectKeys(cover).map(async (key) => {
      const object = await env.MEDIA.get(key)

      return object && new Response(object.body).text()
    }),
  )

const STORED = COURSE.COVER.WIDTHS.map((width) => `cover-${width}`)
const GONE = COURSE.COVER.WIDTHS.map(() => null)

beforeEach(async () => {
  await seedCatalogue()
})

describe("uploadCourseCover", () => {
  it("stores every size of the cover in R2 under the covers prefix and records its key on the course", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    const put = vi.spyOn(env.MEDIA, "put")

    const { cover } = await upload()

    expect(cover).toMatch(COVER_KEY)
    await expect(storedCover()).resolves.toBe(cover)
    await expect(storedTexts(present(cover))).resolves.toStrictEqual(STORED)
    expect(put.mock.calls.map(([key, , options]) => [key, options])).toStrictEqual(
      coverObjectKeys(present(cover)).map((key) => [key, { httpMetadata: { contentType: COURSE.COVER.STORED_TYPES.webp } }]),
    )
  })

  it("stores a JPEG cover under a jpg key", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    const { cover } = await upload({ courseId: IDS.COURSE, entries: variants(COURSE.COVER.STORED_TYPES.jpg) })

    expect(cover).toMatch(/\.jpg$/u)
  })

  it("replaces the cover and deletes the files of the one it replaces", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    const first = await upload()

    const second = await upload()

    expect(second.cover).not.toBe(first.cover)
    await expect(storedTexts(present(first.cover))).resolves.toStrictEqual(GONE)
    await expect(storedTexts(present(second.cover))).resolves.toStrictEqual(STORED)
  })

  it.each([
    { entries: variants("image/gif"), name: "a type it would not serve" },
    {
      entries: [...variants().slice(1), { image: image({ type: COURSE.COVER.STORED_TYPES.jpg, width: SMALLEST }), width: SMALLEST }],
      name: "sizes of different types",
    },
    { entries: variants().slice(1), name: "a missing size" },
    { entries: sized(() => new File([], "blob", { type: COURSE.COVER.STORED_TYPES.webp })), name: "an empty file" },
    {
      entries: sized(
        () =>
          new File([new Uint8Array(COURSE.LIMITS.coverMaxMegabytes * FILE_SIZE.BYTES_PER_MEGABYTE + 1)], "blob", {
            type: COURSE.COVER.STORED_TYPES.webp,
          }),
      ),
      name: "a file over the limit",
    },
  ])("refuses $name and stores nothing", async ({ entries }) => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    const put = vi.spyOn(env.MEDIA, "put")

    await expect(upload({ courseId: IDS.COURSE, entries })).rejects.toThrow(ERROR_CODES.VALIDATION_ERROR.code)
    expect(put).not.toHaveBeenCalled()
  })

  it("reports a missing course as not found and stores nothing", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    const put = vi.spyOn(env.MEDIA, "put")

    await expect(upload({ courseId: MISSING_ID })).rejects.toThrow(ERROR_CODES.NOT_FOUND.code)
    expect(put).not.toHaveBeenCalled()
  })

  it("deletes what it stored when a size cannot be stored, and keeps the course's cover", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    const { cover } = await upload()
    vi.spyOn(console, "error").mockReturnValue()
    const remove = vi.spyOn(env.MEDIA, "delete")
    vi.spyOn(env.MEDIA, "put").mockRejectedValueOnce(new Error("R2 is unavailable"))

    await expect(upload()).rejects.toThrow(ERROR_CODES.INTERNAL_ERROR.code)
    await expect(storedCover()).resolves.toBe(cover)
    expect(remove).toHaveBeenCalledOnce()
    expect(remove.mock.calls[0]?.[0]).not.toContain(cover)
  })

  it("keeps what it stored when the database does not say whether the course points at it", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    vi.spyOn(console, "error").mockReturnValue()
    const remove = vi.spyOn(env.MEDIA, "delete")
    vi.spyOn(db, "update").mockImplementationOnce(() => {
      throw new Error("D1 is unavailable")
    })

    await expect(upload()).rejects.toThrow(ERROR_CODES.INTERNAL_ERROR.code)
    expect(remove).not.toHaveBeenCalled()
  })

  it("deletes the stored files of a course deleted while they upload", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    const put = env.MEDIA.put.bind(env.MEDIA)
    const keys: string[] = []
    vi.spyOn(env.MEDIA, "put").mockImplementation(async (key, value, options) => {
      keys.push(key)
      await db.delete(course).where(eq(course.id, IDS.COURSE))

      return put(key, value, options)
    })

    await expect(upload()).rejects.toThrow(ERROR_CODES.NOT_FOUND.code)

    const left = await Promise.all(keys.map((key) => env.MEDIA.head(key)))

    expect(left).toStrictEqual(keys.map(() => null))
  })

  it("limits how often one address uploads", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    await Array.fromAsync({ length: COURSE.COVER.UPLOAD_RATE_LIMIT.max }, () => upload())

    await expect(upload()).rejects.toThrow(ERROR_CODES.TOO_MANY_REQUESTS.code)
  })

  it("requires the course update permission", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.CUSTOMER })

    await expect(upload()).rejects.toThrow(ERROR_CODES.FORBIDDEN.code)
  })
})

describe("removeCourseCover", () => {
  it("clears the cover and deletes its files", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    const { cover } = await upload()

    await expect(executeMutation({ options: removeCourseCoverMutation, variables: { courseId: IDS.COURSE } })).resolves.toStrictEqual({
      id: IDS.COURSE,
    })

    await expect(storedCover()).resolves.toBeNull()
    await expect(storedTexts(present(cover))).resolves.toStrictEqual(GONE)
  })

  it("leaves a course without a cover as it is", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    const remove = vi.spyOn(env.MEDIA, "delete")

    await executeMutation({ options: removeCourseCoverMutation, variables: { courseId: IDS.COURSE } })

    await expect(storedCover()).resolves.toBeNull()
    expect(remove).not.toHaveBeenCalled()
  })

  it("reports a missing course as not found", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    await expect(executeMutation({ options: removeCourseCoverMutation, variables: { courseId: MISSING_ID } })).rejects.toThrow(
      ERROR_CODES.NOT_FOUND.code,
    )
  })

  it("requires the course update permission", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.CUSTOMER })

    await expect(executeMutation({ options: removeCourseCoverMutation, variables: { courseId: IDS.COURSE } })).rejects.toThrow(
      ERROR_CODES.FORBIDDEN.code,
    )
  })
})

describe("cover files of removed courses", () => {
  it("deletes the cover of a deleted course", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    const { cover } = await upload()

    await executeMutation({ options: deleteCoursesMutation, variables: { courseIds: [IDS.COURSE] } })

    await expect(storedTexts(present(cover))).resolves.toStrictEqual(GONE)
  })

  it("deletes the cover of a course an import removes, keeps a kept course's cover and leaves covers out of the file", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    const { cover } = await upload()
    const exported = await executeMutation({ options: exportCoursesMutation, variables: { courseId: IDS.TUTORIAL } })

    const file = jsonFileText(exported)
    const read = readCourseDocument(file)
    assert(read.outcome === COURSE.IMPORT.VALID, "The exported file does not read back")

    const plan = await planCourseImport({ document: read.document, removeMissing: true })
    await applyCourseImport(plan)

    expect(file).not.toContain("cover")
    expect(plan.objectKeys).toStrictEqual(coverObjectKeys(present(cover)))
    await expect(storedTexts(present(cover))).resolves.toStrictEqual(GONE)
  })
})
