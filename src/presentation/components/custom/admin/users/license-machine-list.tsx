import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { License } from "~/src/modules/license/license.types"

export const LicenseMachineList = ({
  machines,
}: {
  readonly machines: Extract<License["userMachines"], { activations: unknown }>
}): JSX.Element => {
  const t = useTranslations()

  if (machines.activations.length === 0) {
    return <p className="text-sm text-muted-foreground">{t("pages.admin.users.license.activations.none")}</p>
  }

  const platform = (machine: License["machine"]): string => {
    if (machine.platform === undefined) {
      return t("pages.admin.users.license.activations.unknownPlatform")
    }

    return t(`pages.admin.users.license.activations.platforms.${machine.platform}`)
  }

  return (
    <ul className="flex flex-col divide-y divide-border">
      {machines.activations.map((machine) => (
        <li className="flex flex-col gap-0.5 py-2 first:pt-0 last:pb-0" key={machine.id}>
          <span className="text-sm font-medium wrap-anywhere text-foreground">{machine.label}</span>
          <span className="flex flex-wrap gap-x-3 text-spec text-muted-foreground">
            <span>{platform(machine)}</span>
            <span>{t("pages.admin.users.license.activations.activated", { date: t("dates.dateTime", { value: machine.createdAt }) })}</span>
          </span>
        </li>
      ))}
    </ul>
  )
}
