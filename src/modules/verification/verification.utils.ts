import { VERIFY_EMAIL_STATUS, type VerifyEmailStatus } from "~/src/modules/verification/verification.constants"

export const verifyEmailStatus = ({
  failed,
  signedIn,
  verified,
}: {
  readonly failed: boolean
  readonly signedIn: boolean
  readonly verified: boolean
}): VerifyEmailStatus => {
  if (failed) {
    return VERIFY_EMAIL_STATUS.INVALID
  }

  if (verified && !signedIn) {
    return VERIFY_EMAIL_STATUS.CONFIRMED
  }

  return VERIFY_EMAIL_STATUS.PENDING
}
