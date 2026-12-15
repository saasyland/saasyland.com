import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { useRouterState } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { LICENSE_STATUS } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"
import { licenseSearchSchema } from "~/src/modules/license/license.zod"
import { licenseSetupQuery } from "~/src/modules/license/use-cases/get-current-license"

import { CLI_SETUP_LINES } from "~/src/data/cli"
import { LICENSE_SETUP_ID } from "~/src/data/license"

import { AnchorButton, LinkButton } from "~/src/presentation/components/shadcn/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"

import { CommandLine } from "~/src/presentation/components/custom/app/command-line"

import { ROUTES } from "~/src/routes"

const [ACTIVATE_LINE, INIT_LINE] = CLI_SETUP_LINES

const QUICK_START_STEP = {
  ACTIVATE: "activate",
  ANOTHER: "another",
  INIT: "init",
} as const

const quickStartStep = (license: Pick<License["select"], "activatedAt" | "deliveredAt">) => {
  if (license.activatedAt === null) {
    return { line: ACTIVATE_LINE, step: QUICK_START_STEP.ACTIVATE }
  }

  if (license.deliveredAt === null) {
    return { line: INIT_LINE, step: QUICK_START_STEP.INIT }
  }

  return { line: INIT_LINE, step: QUICK_START_STEP.ANOTHER }
}

export const QuickStart = (): JSX.Element | undefined => {
  const t = useTranslations("pages.license")

  const checkoutId = useRouterState({ select: ({ location }) => licenseSearchSchema.parse(location.search).checkoutId })

  const { license } = useSuspenseQuery(licenseSetupQuery).data

  if (license?.status !== LICENSE_STATUS.ACTIVE || checkoutId !== undefined) {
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
        <CommandLine copyLabel={t("copy.command", { command: line.command })} isCommand value={line.command} />
      </CardContent>
      <CardFooter className="flex-wrap gap-2">
        <LinkButton hash={LICENSE_SETUP_ID} size="sm" to={ROUTES.APP.LICENSE} variant="outline">
          {t("quickStart.steps")}
        </LinkButton>
        <AnchorButton href={ROUTES.DOCS.CLI} size="sm" variant="ghost">
          {t("quickStart.guide")}
        </AnchorButton>
      </CardFooter>
    </Card>
  )
}
