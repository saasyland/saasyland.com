import { describe, expect, it } from "vite-plus/test"

import { VERIFICATION } from "~/src/modules/verification/verification.constants"
import { verifyEmailStatus } from "~/src/modules/verification/verification.utils"

describe(verifyEmailStatus, () => {
  it("reports an invalid link whatever else is known", () => {
    expect(verifyEmailStatus({ failed: true, signedIn: false, verified: true })).toBe(VERIFICATION.VERIFY_EMAIL_STATUS.INVALID)
    expect(verifyEmailStatus({ failed: true, signedIn: true, verified: false })).toBe(VERIFICATION.VERIFY_EMAIL_STATUS.INVALID)
  })

  it("reports a confirmed address once the link verified it in a browser that is not signed in", () => {
    expect(verifyEmailStatus({ failed: false, signedIn: false, verified: true })).toBe(VERIFICATION.VERIFY_EMAIL_STATUS.CONFIRMED)
  })

  it("keeps waiting while the address is unverified or the browser is already signed in", () => {
    expect(verifyEmailStatus({ failed: false, signedIn: false, verified: false })).toBe(VERIFICATION.VERIFY_EMAIL_STATUS.PENDING)
    expect(verifyEmailStatus({ failed: false, signedIn: true, verified: true })).toBe(VERIFICATION.VERIFY_EMAIL_STATUS.PENDING)
  })
})
