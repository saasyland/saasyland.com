import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"
import { LICENSE } from "~/src/modules/license/license.constants"
import { quickStartStep } from "~/src/modules/license/license.utils"
import { licenseSetupQuery } from "~/src/modules/license/use-cases/get-current-license"

import { AnchorButton } from "~/src/presentation/components/shadcn/button"
import { LinkButton } from "~/src/presentation/components/shadcn/button/link-button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"

import { CommandLine } from "~/src/presentation/components/custom/app/command-line"

import { ROUTES, ROUTE_IDS } from "~/src/routes"

const route = getRouteApi(ROUTE_IDS.APP.INDEX)

export const QuickStart = (): JSX.Element | undefined => {
  const t = useTranslations("pages.license")

  const { checkoutId } = route.useSearch()

  const { license } = useSuspenseQuery(licenseSetupQuery).data

  if (license?.status !== LICENSE.STATUS.ACTIVE || checkoutId) {
    return
  }

  const { line, step } = quickStartStep(license)

  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <CardTitle>
          <h2>{t("quickStart.title")}</h2>
        </CardTitle>
        <CardDescription>{t(`quickStart.${step}`)}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col justify-center">
        <CommandLine isCommand value={line.command} />
      </CardContent>
      <CardFooter className="flex-wrap gap-2">
        <LinkButton hash={ELEMENT_IDS.LICENSE_SETUP} size="sm" to={ROUTES.APP.LICENSE} variant="outline">
          {t("quickStart.steps")}
        </LinkButton>
        <AnchorButton href={ROUTES.DOCS.CLI} size="sm" variant="ghost">
          {t("quickStart.guide")}
        </AnchorButton>
      </CardFooter>
    </Card>
  )
}
