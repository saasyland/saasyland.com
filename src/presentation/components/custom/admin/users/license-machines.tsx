import { type JSX, useId } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"
import { userActivationsQuery } from "~/src/modules/license/use-cases/get-user-activations"

import { LicenseMachineCount } from "~/src/presentation/components/custom/admin/users/license-machine-count"
import { LicenseMachineList } from "~/src/presentation/components/custom/admin/users/license-machine-list"
import { UnavailableNotice } from "~/src/presentation/components/custom/feedback/unavailable-notice"

import { ROUTES } from "~/src/routes"

const route = getRouteApi(ROUTES.ADMIN.USERS.USER)

export const LicenseMachines = (): JSX.Element | undefined => {
  const t = useTranslations("pages.admin.users.license.activations")
  const titleId = useId()

  const { userId } = route.useParams()
  const { machines } = useSuspenseQuery(userActivationsQuery({ userIds: [userId] })).data
  const owned = machines.find((entry) => entry.userId === userId)

  if (owned) {
    return (
      <section aria-labelledby={titleId} className="flex flex-col gap-3 border-t border-border pt-4">
        <h3 className="text-sm font-medium text-foreground" id={titleId}>
          {t("title")}
        </h3>
        {owned.outcome === READ_OUTCOME.NONE && <p className="text-sm text-muted-foreground">{t("noKey")}</p>}
        {owned.outcome === READ_OUTCOME.UNAVAILABLE && (
          <UnavailableNotice description={t("unavailable.description")} title={t("unavailable.title")} />
        )}
        {owned.outcome === READ_OUTCOME.READY && (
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
}
