import { type SymmetricEncryptOptions, symmetricEncrypt } from "better-auth/crypto"

import { TEST_BACKUP_CODES, TEST_TWO_FACTOR_SECRET } from "~/e2e/data/accounts"

const IMPORTED_TOTP_SECRET_PREFIX = "base32:"

export const encryptedTestTwoFactor = async (key: SymmetricEncryptOptions["key"]) => {
  const [secret, backupCodes] = await Promise.all([
    symmetricEncrypt({ data: `${IMPORTED_TOTP_SECRET_PREFIX}${TEST_TWO_FACTOR_SECRET}`, key }),
    symmetricEncrypt({ data: JSON.stringify(TEST_BACKUP_CODES), key }),
  ])

  return { backupCodes, secret }
}
