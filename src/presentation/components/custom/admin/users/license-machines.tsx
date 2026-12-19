import { type JSX, useId } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { LICENSE_MACHINES } from "~/src/modules/license/license.constants"
import { userActivationsQuery } from "~/src/modules/license/use-cases/get-user-activations"

import { LicenseMachineCount } from "~/src/presentation/components/custom/admin/users/license-machine-count"
import { LicenseMachineList } from "~/src/presentation/components/custom/admin/users/license-machine-list"
import { UnavailableNotice } from "~/src/presentation/components/custom/unavailable-notice"

const route = getRouteApi("/admin/users/$userId")

export const LicenseMachines = (): JSX.Element | undefined => {
  const t = useTranslations("pages.admin.users.license.activations")
  const titleId = useId()

  const { userId } = route.useParams()
  const { machines } = useSuspenseQuery(userActivationsQuery({ userIds: [userId] })).data
  const owned = machines.find((entry) => entry.userId === userId)

  if (owned === undefined) {
    return
  }

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3 border-t border-border pt-4">
      <h3 className="text-sm font-medium text-foreground" id={titleId}>
        {t("title")}
      </h3>
      {owned.state === LICENSE_MACHINES.NO_KEY && <p className="text-sm text-muted-foreground">{t("noKey")}</p>}
      {owned.state === LICENSE_MACHINES.UNAVAILABLE && (
        <UnavailableNotice description={t("unavailable.description")} title={t("unavailable.title")} />
      )}
      {owned.state === LICENSE_MACHINES.LISTED && (
        <>
          <p className="text-sm text-muted-foreground">
            <LicenseMachineCount machines={owned} />
          </p>
          <LicenseMachineList machines={owned} />
        </>
      )}
    </section>
  )
}
