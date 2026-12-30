import { useTranslations } from "use-intl/react"

import type { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"
import type { License } from "~/src/modules/license/license.types"

export const LicenseMachineCount = ({
  machines,
}: {
  readonly machines: Extract<License["userMachines"], { outcome: typeof READ_OUTCOME.READY }>
}): string => {
  const t = useTranslations("pages.admin.users.license.activations")
  const used = machines.activations.length

  if (typeof machines.limit === "number") {
    return t("count", { limit: machines.limit, used })
  }

  return t("unlimited", { used })
}
