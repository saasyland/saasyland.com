import type { JSX, ReactNode } from "react"

import { CLI_VARIABLE } from "@saasyland/stack/cli"
import { useSuspenseQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { LICENSE_STATUS } from "~/src/modules/license/license.constants"
import { licenseSetupQuery } from "~/src/modules/license/use-cases/get-current-license"

import { CLI_REFERENCE_LINES } from "~/src/data/cli"

import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"

import { CommandLine } from "~/src/presentation/components/custom/app/command-line"
import { INLINE_LINK_CLASS } from "~/src/presentation/components/custom/link-styles"

import { ROUTES } from "~/src/routes"

const CI_TAGS = {
  code: (chunks: ReactNode) => <code className="font-mono text-foreground">{chunks}</code>,
  variable: CLI_VARIABLE.LICENSE_KEY,
}

const AGREEMENT_TAGS = {
  licence: (chunks: ReactNode) => (
    <Link className={INLINE_LINK_CLASS} to={ROUTES.LICENCE}>
      {chunks}
    </Link>
  ),
}

export const LicenseCommands = (): JSX.Element | undefined => {
  const t = useTranslations()

  const { license } = useSuspenseQuery(licenseSetupQuery).data

  if (license?.status === LICENSE_STATUS.ACTIVE) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>{t("pages.license.commandsTitle")}</h2>
          </CardTitle>
          <CardDescription>{t.rich("pages.license.ci", CI_TAGS)}</CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-4 md:grid-cols-2">
            {CLI_REFERENCE_LINES.map(({ command, id }) => (
              <div className="flex min-w-0 flex-col gap-1.5" key={id}>
                <dt>
                  <CommandLine isCommand value={command} />
                </dt>
                <dd className="text-sm text-pretty text-muted-foreground">{t(`pages.license.commands.${id}`)}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
        <CardFooter>
          <p className="text-spec leading-relaxed text-muted-foreground">{t.rich("pages.license.agreement", AGREEMENT_TAGS)}</p>
        </CardFooter>
      </Card>
    )
  }
}
