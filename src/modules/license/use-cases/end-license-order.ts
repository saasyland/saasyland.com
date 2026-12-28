import "@tanstack/react-start/server-only"

import { polar } from "~/src/integrations/polar/polar.config"

import { orderUpgrade } from "~/src/modules/license/license.server"
import type { License } from "~/src/modules/license/license.types"
import { getLicense } from "~/src/modules/license/use-cases/get-license"
import { revertLicenseUpgrade } from "~/src/modules/license/use-cases/revert-license-upgrade"
import { revokeLicense } from "~/src/modules/license/use-cases/revoke-license"
import { sendLicenseRevocationEmail } from "~/src/modules/license/use-cases/send-license-revocation-email"
import { sendUpgradeRevocationEmail } from "~/src/modules/license/use-cases/send-upgrade-revocation-email"
import type { Order } from "~/src/modules/order/order.types"
import type { User } from "~/src/modules/user/user.types"

export const endLicenseOrder = async ({
  polarOrderId,
  recipient,
  status,
}: {
  readonly polarOrderId: Order["select"]["id"]
  readonly recipient: Readonly<Pick<User["select"], "email" | "id">>
  readonly status: License["revokedStatus"]
}): Promise<void> => {
  await revokeLicense({ polarOrderId, status, userId: recipient.id })
  const current = await getLicense(recipient.id)

  if (current?.polarOrderId === polarOrderId) {
    await sendLicenseRevocationEmail({ polarOrderId, recipient, status })

    return
  }

  const order = await polar.orders.get(polarOrderId)
  const upgrade = orderUpgrade(order)

  if (upgrade) {
    await revertLicenseUpgrade({ ...upgrade, userId: recipient.id })
    await sendUpgradeRevocationEmail({ order, recipient, status, upgrade })
  }
}
