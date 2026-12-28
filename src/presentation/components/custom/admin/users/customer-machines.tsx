import type { JSX } from "react"

import { useQuery } from "@tanstack/react-query"
import { ChevronDown } from "lucide-react"
import { Dialog } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"
import type { License } from "~/src/modules/license/license.types"
import { userActivationsQuery } from "~/src/modules/license/use-cases/get-user-activations"
import type { User } from "~/src/modules/user/user.types"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Popover, PopoverTitle, PopoverTrigger } from "~/src/presentation/components/shadcn/popover"
import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { LicenseMachineCount } from "~/src/presentation/components/custom/admin/users/license-machine-count"
import { LicenseMachineList } from "~/src/presentation/components/custom/admin/users/license-machine-list"

export const CustomerMachines = ({
  accounts,
  userId,
}: {
  readonly accounts: License["getUserActivations"]["userIds"]
  readonly userId: User["select"]["id"]
}): JSX.Element => {
  const t = useTranslations("pages.admin.users.license.activations")

  const { data, isPending } = useQuery(userActivationsQuery({ userIds: accounts }))

  if (isPending) {
    return <Skeleton className="h-lh w-20 scale-y-70 text-sm" />
  }

  const owned = data?.machines.find((entry) => entry.userId === userId)

  if (!data || owned?.outcome === READ_OUTCOME.UNAVAILABLE) {
    return <span className="text-sm text-muted-foreground">{t("polarUnavailable")}</span>
  }

  if (!owned) {
    return <span className="text-sm text-muted-foreground">{t("noLicense")}</span>
  }

  if (owned.outcome === READ_OUTCOME.NONE) {
    return <span className="text-sm text-muted-foreground">{t("noKeyShort")}</span>
  }

  return (
    <PopoverTrigger>
      <Button className="-ml-2.5 font-normal" size="sm" variant="ghost">
        <LicenseMachineCount machines={owned} />
        <ChevronDown aria-hidden data-icon="inline-end" />
      </Button>
      <Popover placement="bottom start">
        <Dialog className="flex flex-col gap-2.5 outline-hidden">
          <PopoverTitle className="text-sm" slot="title">
            {t("title")}
          </PopoverTitle>
          <LicenseMachineList machines={owned} />
        </Dialog>
      </Popover>
    </PopoverTrigger>
  )
}
