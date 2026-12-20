import type * as zod from "zod"

import type { license } from "~/src/modules/license/license.schema"
import type { licenseZodSchemas } from "~/src/modules/license/license.zod"
import type { getCurrentLicenseActivations } from "~/src/modules/license/use-cases/get-current-license-activations"
import type { getLicenseCounts } from "~/src/modules/license/use-cases/get-license-counts"
import type { getUnlicensedOrders } from "~/src/modules/license/use-cases/get-unlicensed-orders"
import type { getUserActivations } from "~/src/modules/license/use-cases/get-user-activations"
import type { getUserLicense } from "~/src/modules/license/use-cases/get-user-license"

export interface License {
  select: typeof license.$inferSelect
  insert: typeof license.$inferInsert
  userLicense: Awaited<ReturnType<typeof getUserLicense>>["license"]
  licenseCount: Awaited<ReturnType<typeof getLicenseCounts>>["rows"][number]
  unlicensedOrder: Awaited<ReturnType<typeof getUnlicensedOrders>>["rows"][number]
  currentMachines: Awaited<ReturnType<typeof getCurrentLicenseActivations>>
  userMachines: Awaited<ReturnType<typeof getUserActivations>>["machines"][number]
  machine: Extract<License["userMachines"], { activations: unknown }>["activations"][number]
  assignUnlicensedOrder: zod.input<typeof licenseZodSchemas.assignUnlicensedOrder>
  deactivateLicense: zod.input<typeof licenseZodSchemas.deactivateLicense>
  getUpgradePrice: zod.input<typeof licenseZodSchemas.getUpgradePrice>
  getUserActivations: zod.input<typeof licenseZodSchemas.getUserActivations>
  getUserLicense: zod.input<typeof licenseZodSchemas.getUserLicense>
  resendPurchaseConfirmation: zod.input<typeof licenseZodSchemas.resendPurchaseConfirmation>
  revokeUserLicense: zod.input<typeof licenseZodSchemas.revokeUserLicense>
  startCheckout: zod.input<typeof licenseZodSchemas.startCheckout>
}
