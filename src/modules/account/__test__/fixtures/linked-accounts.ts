import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import type { Account } from "~/src/modules/account/account.types"

export const SETTINGS_DATE = new Date("2026-09-20T12:00:00Z")

const linkedAccount = (providerId: string): Account["linked"] => ({
  createdAt: SETTINGS_DATE,
  id: `${providerId}-account`,
  providerId,
})

export const CREDENTIAL_ACCOUNT = linkedAccount(AUTH.PROVIDER.CREDENTIAL)
export const GITHUB_ACCOUNT = linkedAccount(AUTH.PROVIDER.GITHUB)
export const GOOGLE_ACCOUNT = linkedAccount(AUTH.PROVIDER.GOOGLE)
