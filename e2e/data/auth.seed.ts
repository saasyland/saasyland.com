import { readFileSync } from "node:fs"
import { parseEnv } from "node:util"

import { hashPassword } from "better-auth/crypto"
import * as zod from "zod"

import { AUTH_PROVIDER } from "~/src/integrations/better-auth/auth.constants"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { TEST_ACCOUNTS, TEST_ADMIN, TEST_PASSWORD, TWO_FACTOR_TEST_EMAILS } from "~/e2e/data/accounts"
import { type TestSeed, literal } from "~/e2e/data/seed"
import { encryptedTestTwoFactor } from "~/e2e/data/two-factor"

interface TestAccount {
  readonly email: string
  readonly id: string
  readonly name: string
  readonly role: string
}

export const userStatement = ({ email, id, name, role }: TestAccount): string =>
  `INSERT INTO user (id, email, name, role, email_verified) VALUES (${literal(id)}, ${literal(email)}, ${literal(name)}, ${literal(role)}, 1) ON CONFLICT(id) DO UPDATE SET email_verified = 1, role = excluded.role;`

export const accountStatements = async (accounts: readonly TestAccount[]): Promise<string[]> => {
  const password = await hashPassword(TEST_PASSWORD)
  return accounts.flatMap((account) => {
    const credentialId = `${account.id}-credential`
    return [
      `DELETE FROM session WHERE user_id = ${literal(account.id)};`,
      userStatement(account),
      `INSERT INTO account (id, account_id, provider_id, user_id, password) VALUES (${literal(credentialId)}, ${literal(account.id)}, ${literal(AUTH_PROVIDER.CREDENTIAL)}, ${literal(account.id)}, ${literal(password)}) ON CONFLICT(id) DO UPDATE SET password = excluded.password;`,
    ]
  })
}

const { AUTH_SECRET } = zod.object({ AUTH_SECRET: zod.string() }).parse(parseEnv(readFileSync(new URL("../../.env.test", import.meta.url), "utf8")))

const twoFactorStatements = async (): Promise<string[]> => {
  const { backupCodes, secret } = await encryptedTestTwoFactor(AUTH_SECRET)
  return TEST_ACCOUNTS.filter(({ email }) => TWO_FACTOR_TEST_EMAILS.includes(email)).flatMap(({ id }) => {
    const twoFactorId = `${id}-two-factor`
    return [
      `INSERT INTO two_factor (id, secret, backup_codes, user_id, verified) VALUES (${literal(twoFactorId)}, ${literal(secret)}, ${literal(backupCodes)}, ${literal(id)}, 1) ON CONFLICT(user_id) DO UPDATE SET secret = excluded.secret, backup_codes = excluded.backup_codes, verified = 1, failed_verification_count = 0, locked_until = NULL;`,
      `UPDATE "user" SET two_factor_enabled = 1 WHERE id = ${literal(id)};`,
    ]
  })
}

const SEEDED_INVITATION = {
  email: "seeded.invitation.for.a.rather.long.address@example.test",
  expiresAt: Date.UTC(2099, 0, 1),
  id: "test-invitation",
  sentAt: Date.UTC(2026, 10, 20, 9),
  tokenHash: "0".repeat(64),
}

const invitationStatement = (): string =>
  `INSERT INTO invitation (id, email, role, locale, token_hash, invited_by, sent_at, expires_at) VALUES (${literal(SEEDED_INVITATION.id)}, ${literal(SEEDED_INVITATION.email)}, ${literal(ROLE_CODES.CUSTOMER)}, ${literal(I18N.DEFAULT_LOCALE)}, ${literal(SEEDED_INVITATION.tokenHash)}, ${literal(TEST_ADMIN.id)}, ${String(SEEDED_INVITATION.sentAt)}, ${String(SEEDED_INVITATION.expiresAt)}) ON CONFLICT(id) DO NOTHING;`

export const authSeed = async (): Promise<TestSeed> => ({
  objects: [],
  statements: [...(await accountStatements(TEST_ACCOUNTS)), ...(await twoFactorStatements()), invitationStatement()],
})
