import { VERIFICATION } from "~/src/modules/verification/verification.constants"
import type { Verification } from "~/src/modules/verification/verification.types"

export const verifyEmailStatus = ({
  failed,
  signedIn,
  verified,
}: {
  readonly failed: boolean
  readonly signedIn: boolean
  readonly verified: boolean
}): Verification["emailStatus"] => {
  if (failed) {
    return VERIFICATION.VERIFY_EMAIL_STATUS.INVALID
  }

  if (verified && !signedIn) {
    return VERIFICATION.VERIFY_EMAIL_STATUS.CONFIRMED
  }

  return VERIFICATION.VERIFY_EMAIL_STATUS.PENDING
}
