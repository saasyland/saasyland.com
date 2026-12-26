import type { JSX } from "react"

import { ChevronDown } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "~/src/presentation/components/shadcn/collapsible"

import { LicenseTiers } from "~/src/presentation/components/custom/app/license/license-tiers"

export const ComparedTiers = (): JSX.Element => {
  const t = useTranslations("pages.license.buy")

  return (
    <Collapsible className="group flex flex-col gap-4">
      <CollapsibleTrigger className="flex w-fit cursor-pointer items-center gap-2 rounded-md text-body-sm font-medium text-foreground underline-offset-4 outline-none hover:underline data-focus-visible:outline-2 data-focus-visible:outline-offset-4 data-focus-visible:outline-ring data-focus-visible:outline-solid">
        {t("compare")}
        <ChevronDown
          aria-hidden
          className="size-4 text-muted-foreground transition-transform duration-200 ease-exp group-data-expanded:rotate-180 motion-reduce:transition-none"
          strokeWidth={2}
        />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <LicenseTiers />
      </CollapsibleContent>
    </Collapsible>
  )
}
