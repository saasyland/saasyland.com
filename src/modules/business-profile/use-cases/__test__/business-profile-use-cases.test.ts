import { env } from "cloudflare:workers"

import { and, asc, eq } from "drizzle-orm"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { present } from "~/src/platform/testing/lib/present"
import { executeMutation, executeQuery } from "~/src/platform/testing/lib/query"
import { signInAs } from "~/src/platform/testing/lib/session"

import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { AUDIT_LOG_ACTION } from "~/src/modules/audit-log/audit-log.constants"
import { auditLog } from "~/src/modules/audit-log/audit-log.schema"
import {
  BUSINESS_ADDRESS_MAX_LENGTH,
  BUSINESS_NAME_MAX_LENGTH,
  BUSINESS_PROFILE_ID,
} from "~/src/modules/business-profile/business-profile.constants"
import {
  BUSINESS_LOGO_MAX_BYTES,
  BUSINESS_LOGO_STORED_TYPES,
  BUSINESS_LOGO_UPLOADS_PER_MINUTE,
  logoFormData,
} from "~/src/modules/business-profile/business-profile.logo"
import { businessProfile } from "~/src/modules/business-profile/business-profile.schema"
import { businessProfileQuery } from "~/src/modules/business-profile/use-cases/get-business-profile"
import { removeBusinessLogoMutation } from "~/src/modules/business-profile/use-cases/remove-business-logo"
import { updateBusinessProfileMutation } from "~/src/modules/business-profile/use-cases/update-business-profile"
import { uploadBusinessLogoMutation } from "~/src/modules/business-profile/use-cases/upload-business-logo"

import { APP_NAME, CONTACT_EMAIL } from "~/src/presentation/branding"

const LOGO_KEY = /^logos\/[\da-f-]{36}\.webp$/u

const PROFILE = { address: "1 Example Street\n00-001 Warsaw", name: "Example Ltd", supportEmail: "support@example.test" }

const image = ({
  body = "logo",
  type = BUSINESS_LOGO_STORED_TYPES.webp,
}: { readonly body?: BlobPart; readonly type?: string } = {}): File => new File([body], "blob", { type })

const upload = (file: File = image()) => executeMutation({ options: uploadBusinessLogoMutation, variables: logoFormData(file) })

const storedText = async (key: string): Promise<string | null> => {
  const object = await env.MEDIA.get(key)

  return object && new Response(object.body).text()
}

const removeProfile = (): PromiseLike<unknown> => db.delete(businessProfile)

const PROFILE_EDITOR_ID = "business-profile-editor"

const profileChangesBy = async (actorId: string): Promise<string[]> => {
  const rows = await db
    .select({ targetId: auditLog.targetId })
    .from(auditLog)
    .where(and(eq(auditLog.action, AUDIT_LOG_ACTION.UPDATE_BUSINESS_PROFILE), eq(auditLog.actorId, actorId)))
    .orderBy(asc(auditLog.id))

  return rows.map(({ targetId }) => targetId)
}

beforeEach(async () => {
  await removeProfile()
  await db.insert(businessProfile).values({})
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe("getBusinessProfile", () => {
  it("starts from the site's name and contact address, with no postal address and no logo", async () => {
    signInAs({ role: ROLE_CODES.ADMIN, userId: "business-admin" })

    await expect(executeQuery(businessProfileQuery)).resolves.toStrictEqual({
      address: "",
      logo: null,
      name: APP_NAME,
      supportEmail: CONTACT_EMAIL,
    })
  })

  it("reports a missing profile as not found", async () => {
    signInAs({ role: ROLE_CODES.ADMIN, userId: "business-admin" })
    await removeProfile()

    await expect(executeQuery(businessProfileQuery)).rejects.toThrow(ERROR_CODES.NOT_FOUND)
  })

  it("requires the settings permission", async () => {
    signInAs({ role: ROLE_CODES.CUSTOMER, userId: "business-admin" })

    await expect(executeQuery(businessProfileQuery)).rejects.toThrow(ERROR_CODES.FORBIDDEN)

    signInAs({ role: ROLE_CODES.EDITOR, userId: "business-admin" })

    await expect(executeQuery(businessProfileQuery)).rejects.toThrow(ERROR_CODES.FORBIDDEN)
  })
})

describe("updateBusinessProfile", () => {
  it("saves the trimmed name, support email and address, and keeps the logo", async () => {
    signInAs({ role: ROLE_CODES.ADMIN, userId: "business-admin" })
    const { logo } = await upload()

    const saved = await executeMutation({
      options: updateBusinessProfileMutation,
      variables: {
        address: `  ${PROFILE.address}  `,
        name: ` ${PROFILE.name} `,
        supportEmail: ` ${PROFILE.supportEmail} `,
      },
    })

    expect(saved).toStrictEqual(PROFILE)
    await expect(executeQuery(businessProfileQuery)).resolves.toStrictEqual({ ...PROFILE, logo })
  })

  it.each([
    { input: { ...PROFILE, name: "  " }, name: "an empty name" },
    { input: { ...PROFILE, name: "x".repeat(BUSINESS_NAME_MAX_LENGTH + 1) }, name: "a name over the limit" },
    { input: { ...PROFILE, supportEmail: "support" }, name: "an address that is no email" },
    { input: { ...PROFILE, address: "x".repeat(BUSINESS_ADDRESS_MAX_LENGTH + 1) }, name: "an address over the limit" },
  ])("refuses $name and keeps the saved profile", async ({ input }) => {
    signInAs({ role: ROLE_CODES.ADMIN, userId: "business-admin" })

    await expect(executeMutation({ options: updateBusinessProfileMutation, variables: input })).rejects.toThrow(ERROR_CODES.VALIDATION)
    await expect(executeQuery(businessProfileQuery)).resolves.toMatchObject({ name: APP_NAME })
  })

  it("reports a missing profile as not found", async () => {
    signInAs({ role: ROLE_CODES.ADMIN, userId: "business-admin" })
    await removeProfile()

    await expect(executeMutation({ options: updateBusinessProfileMutation, variables: PROFILE })).rejects.toThrow(ERROR_CODES.NOT_FOUND)
  })

  it("requires the settings permission", async () => {
    signInAs({ role: ROLE_CODES.CUSTOMER, userId: "business-admin" })

    await expect(executeMutation({ options: updateBusinessProfileMutation, variables: PROFILE })).rejects.toThrow(ERROR_CODES.FORBIDDEN)

    signInAs({ role: ROLE_CODES.EDITOR, userId: "business-admin" })

    await expect(executeMutation({ options: updateBusinessProfileMutation, variables: PROFILE })).rejects.toThrow(ERROR_CODES.FORBIDDEN)
  })
})

describe("uploadBusinessLogo", () => {
  it("stores the logo in R2 under the logos prefix with its type and records its key", async () => {
    signInAs({ role: ROLE_CODES.ADMIN, userId: "business-admin" })
    const put = vi.spyOn(env.MEDIA, "put")

    const { logo } = await upload()

    expect(logo).toMatch(LOGO_KEY)
    await expect(storedText(present(logo))).resolves.toBe("logo")
    expect(put.mock.calls.map(([key, , options]) => [key, options])).toStrictEqual([
      [logo, { httpMetadata: { contentType: BUSINESS_LOGO_STORED_TYPES.webp } }],
    ])
  })

  it("stores a PNG logo under a png key", async () => {
    signInAs({ role: ROLE_CODES.ADMIN, userId: "business-admin" })

    const { logo } = await upload(image({ type: BUSINESS_LOGO_STORED_TYPES.png }))

    expect(logo).toMatch(/\.png$/u)
  })

  it("replaces the logo and deletes the file of the one it replaces", async () => {
    signInAs({ role: ROLE_CODES.ADMIN, userId: "business-admin" })
    const first = await upload()

    const second = await upload()

    expect(second.logo).not.toBe(first.logo)
    await expect(storedText(present(first.logo))).resolves.toBeNull()
    await expect(storedText(present(second.logo))).resolves.toBe("logo")
  })

  it.each([
    { file: image({ type: "image/gif" }), name: "a type it would not serve" },
    { file: image({ body: "", type: BUSINESS_LOGO_STORED_TYPES.webp }), name: "an empty file" },
    {
      file: image({ body: new Uint8Array(BUSINESS_LOGO_MAX_BYTES + 1), type: BUSINESS_LOGO_STORED_TYPES.webp }),
      name: "a file over the limit",
    },
  ])("refuses $name and stores nothing", async ({ file }) => {
    signInAs({ role: ROLE_CODES.ADMIN, userId: "business-admin" })
    const put = vi.spyOn(env.MEDIA, "put")

    await expect(upload(file)).rejects.toThrow(ERROR_CODES.VALIDATION)
    expect(put).not.toHaveBeenCalled()
  })

  it("reports a missing profile as not found and stores nothing", async () => {
    signInAs({ role: ROLE_CODES.ADMIN, userId: "business-admin" })
    await removeProfile()
    const put = vi.spyOn(env.MEDIA, "put")

    await expect(upload()).rejects.toThrow(ERROR_CODES.NOT_FOUND)
    expect(put).not.toHaveBeenCalled()
  })

  it("deletes the stored file when the profile disappears while it uploads", async () => {
    signInAs({ role: ROLE_CODES.ADMIN, userId: "business-admin" })
    const put = env.MEDIA.put.bind(env.MEDIA)
    const keys: string[] = []
    vi.spyOn(env.MEDIA, "put").mockImplementation(async (key, value, options) => {
      keys.push(key)
      await removeProfile()

      return put(key, value, options)
    })

    await expect(upload()).rejects.toThrow(ERROR_CODES.NOT_FOUND)
    await expect(Promise.all(keys.map((key) => env.MEDIA.head(key)))).resolves.toStrictEqual([null])
  })

  it("limits how often one address uploads", async () => {
    signInAs({ role: ROLE_CODES.ADMIN, userId: "business-admin" })
    for (let count = 0; count < BUSINESS_LOGO_UPLOADS_PER_MINUTE; count++) {
      await upload()
    }

    await expect(upload()).rejects.toThrow(ERROR_CODES.TOO_MANY_REQUESTS)
  })

  it("requires the settings permission", async () => {
    signInAs({ role: ROLE_CODES.CUSTOMER, userId: "business-admin" })

    await expect(upload()).rejects.toThrow(ERROR_CODES.FORBIDDEN)
  })
})

describe("business profile changes in the audit log", () => {
  it("records every change to the profile and its logo under the admin who made it, and nothing when nothing changes", async () => {
    signInAs({ role: ROLE_CODES.ADMIN, userId: PROFILE_EDITOR_ID })

    await executeMutation({ options: removeBusinessLogoMutation, variables: undefined })
    await upload()
    await executeMutation({ options: updateBusinessProfileMutation, variables: PROFILE })

    await expect(executeMutation({ options: updateBusinessProfileMutation, variables: { ...PROFILE, name: "  " } })).rejects.toThrow(
      ERROR_CODES.VALIDATION,
    )

    await executeMutation({ options: removeBusinessLogoMutation, variables: undefined })

    await expect(profileChangesBy(PROFILE_EDITOR_ID)).resolves.toStrictEqual([
      BUSINESS_PROFILE_ID,
      BUSINESS_PROFILE_ID,
      BUSINESS_PROFILE_ID,
    ])
  })
})

describe("removeBusinessLogo", () => {
  it("clears the logo and deletes its file", async () => {
    signInAs({ role: ROLE_CODES.ADMIN, userId: "business-admin" })
    const { logo } = await upload()

    await executeMutation({ options: removeBusinessLogoMutation, variables: undefined })

    await expect(executeQuery(businessProfileQuery)).resolves.toMatchObject({ logo: null })
    await expect(storedText(present(logo))).resolves.toBeNull()
  })

  it("leaves a profile without a logo as it is", async () => {
    signInAs({ role: ROLE_CODES.ADMIN, userId: "business-admin" })
    const remove = vi.spyOn(env.MEDIA, "delete")

    await executeMutation({ options: removeBusinessLogoMutation, variables: undefined })

    expect(remove).not.toHaveBeenCalled()
  })

  it("reports a missing profile as not found", async () => {
    signInAs({ role: ROLE_CODES.ADMIN, userId: "business-admin" })
    await removeProfile()

    await expect(executeMutation({ options: removeBusinessLogoMutation, variables: undefined })).rejects.toThrow(ERROR_CODES.NOT_FOUND)
  })

  it("requires the settings permission", async () => {
    signInAs({ role: ROLE_CODES.CUSTOMER, userId: "business-admin" })

    await expect(executeMutation({ options: removeBusinessLogoMutation, variables: undefined })).rejects.toThrow(ERROR_CODES.FORBIDDEN)
  })
})
