import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"
import type { License } from "~/src/modules/license/license.types"

import { useFormat } from "~/src/hooks/intl/use-format"

export const LicenseMachineList = ({
  machines,
}: {
  readonly machines: Extract<License["userMachines"], { outcome: typeof READ_OUTCOME.READY }>
}): JSX.Element => {
  const t = useTranslations()
  const format = useFormat()

  if (machines.activations.length === 0) {
    return <p className="text-sm text-muted-foreground">{t("pages.admin.users.license.activations.none")}</p>
  }

  return (
    <ul className="flex flex-col divide-y divide-border">
      {machines.activations.map((machine) => (
        <li className="flex flex-col gap-0.5 py-2 first:pt-0 last:pb-0" key={machine.id}>
          <span className="text-sm font-medium wrap-anywhere text-foreground">{machine.label}</span>
          <span className="flex flex-wrap gap-x-3 text-spec text-muted-foreground">
            <span>{t(`pages.admin.users.license.activations.platforms.${machine.platform ?? "unknown"}`)}</span>
            <span>{t("pages.admin.users.license.activations.activated", { date: format.date({ value: machine.createdAt }) })}</span>
          </span>
        </li>
      ))}
    </ul>
  )
}
