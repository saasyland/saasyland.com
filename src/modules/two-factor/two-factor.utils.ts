import { hasPermission } from "~/src/integrations/better-auth/auth.access"
import type { Auth } from "~/src/integrations/better-auth/auth.types"

import { TWO_FACTOR } from "~/src/modules/two-factor/two-factor.constants"

import { attempt } from "~/src/lib/errors/result"

export const needsTwoFactor = ({ role, twoFactorEnabled }: Pick<Auth["sessionUser"], "role" | "twoFactorEnabled">): boolean =>
  !twoFactorEnabled && hasPermission({ permission: { admin: ["access"] }, role })

export const extractTotpSecret = (totpUri: string): string => {
  const url = attempt(() => new URL(totpUri))

  return url.ok ? (url.value.searchParams.get("secret") ?? totpUri) : totpUri
}

export const createOtpSlotIndices = (length: number): number[] => Array.from({ length }, (_, index) => index)

export const totpKeyBlocks = (key: string): string => key.replaceAll(TWO_FACTOR.TOTP_KEY_BLOCK, "$<block> ")
