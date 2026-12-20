import { useTranslations } from "use-intl/react"

import type { License } from "~/src/modules/license/license.types"

export const LicenseMachineCount = ({
  machines,
}: {
  readonly machines: Extract<License["userMachines"], { activations: unknown }>
}): string => {
  const t = useTranslations("pages.admin.users.license.activations")
  const used = machines.activations.length

  if (machines.limit === null) {
    return t("unlimited", { used })
  }

  return t("count", { limit: machines.limit, used })
}
