import { describe, expect, it } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { createOtpSlotIndices, extractTotpSecret, needsTwoFactor, totpKeyBlocks } from "~/src/modules/two-factor/two-factor.utils"

const OTP_SLOT_COUNT = 6

describe("extract totp secret", () => {
  it("extracts the secret query parameter from a totp uri", () => {
    expect(extractTotpSecret("otpauth://totp/App?secret=ABC123")).toBe("ABC123")
  })

  it("falls back to the original uri when parsing fails", () => {
    expect(extractTotpSecret("not-a-valid-uri")).toBe("not-a-valid-uri")
    expect(extractTotpSecret("otpauth://totp/App")).toBe("otpauth://totp/App")
  })
})

describe("create otp slot indices", () => {
  it("creates zero-based indices for the requested length", () => {
    const expectedIndices = Array.from({ length: OTP_SLOT_COUNT }, (_, index) => index)

    expect(createOtpSlotIndices(OTP_SLOT_COUNT)).toStrictEqual(expectedIndices)
  })
})

describe("totp key blocks", () => {
  it("splits the key into blocks of four characters, without a space after the last one", () => {
    expect(totpKeyBlocks("TESTSECRET")).toBe("TEST SECR ET")
    expect(totpKeyBlocks("TESTSECR")).toBe("TEST SECR")
  })
})

describe(needsTwoFactor, () => {
  it.each([
    { needed: true, role: AUTH.ROLE.ADMIN, twoFactorEnabled: false },
    { needed: true, role: AUTH.ROLE.EDITOR, twoFactorEnabled: null },
    { needed: false, role: AUTH.ROLE.ADMIN, twoFactorEnabled: true },
    { needed: false, role: AUTH.ROLE.CUSTOMER, twoFactorEnabled: false },
    { needed: false, role: null, twoFactorEnabled: false },
  ])("is $needed for the role $role with two-factor authentication $twoFactorEnabled", ({ needed, role, twoFactorEnabled }) => {
    expect(needsTwoFactor({ role, twoFactorEnabled })).toBe(needed)
  })
})
