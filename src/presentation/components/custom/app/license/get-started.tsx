import { type JSX, type ReactNode, useId, useState } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { CLI } from "~/src/modules/_core/constants/cli"
import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"
import { REFUND_TERMS } from "~/src/modules/_core/constants/refund-terms"
import { LICENSE } from "~/src/modules/license/license.constants"
import { licenseSetupQuery } from "~/src/modules/license/use-cases/get-current-license"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"
import { Progress, ProgressLabel } from "~/src/presentation/components/shadcn/progress"

import { CommandLine } from "~/src/presentation/components/custom/app/command-line"
import { GetStartedKey } from "~/src/presentation/components/custom/app/license/get-started-key"
import { GetStartedStep } from "~/src/presentation/components/custom/app/license/get-started-step"

import { INLINE_LINK_CLASS } from "~/src/presentation/styles/classes/links"

import { ROUTES } from "~/src/routes"

const PURCHASE_STEP_NUMBER = 1
const KEY_STEP_NUMBER = 2

const REFUND_TAGS = {
  days: REFUND_TERMS.WITHDRAWAL_DAYS,

  refunds: (chunks: ReactNode) => (
    <Link className={INLINE_LINK_CLASS} to={ROUTES.REFUNDS}>
      {chunks}
    </Link>
  ),
}

export const GetStarted = ({ includesKey }: { readonly includesKey: boolean }): JSX.Element | undefined => {
  const t = useTranslations()
  const headingId = useId()
  const [hasCopiedKey, setHasCopiedKey] = useState(false)

  const { license } = useSuspenseQuery(licenseSetupQuery).data

  if (license?.status === LICENSE.STATUS.ACTIVE) {
    const ran = { [CLI.COMMAND.ACTIVATE]: Boolean(license.activatedAt), [CLI.COMMAND.INIT]: Boolean(license.deliveredAt) }
    const keyDone = hasCopiedKey || ran[CLI.COMMAND.ACTIVATE]
    const steps = [true, ...(includesKey ? [keyDone] : []), ...CLI.SETUP_LINES.map(({ id }) => ran[id])]
    const total = steps.length
    const firstCommandNumber = total - CLI.SETUP_LINES.length + 1
    const done = steps.filter(Boolean).length

    return (
      <section aria-labelledby={headingId} className="scroll-mt-6" id={ELEMENT_IDS.LICENSE_SETUP}>
        <Card>
          <CardHeader>
            <CardTitle>
              <h2 id={headingId}>{t("pages.license.setup.title")}</h2>
            </CardTitle>
            <CardDescription>{t("pages.license.setup.description")}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <Progress className="max-w-md **:data-[slot=progress-indicator]:bg-ring" maxValue={total} value={done}>
              <ProgressLabel className="text-spec font-normal text-muted-foreground">
                {t("pages.license.setup.progress", { done, total })}
              </ProgressLabel>
            </Progress>
            <ol className="divide-y divide-border border-t border-border">
              <GetStartedStep
                done
                number={PURCHASE_STEP_NUMBER}
                title={t("pages.license.setup.steps.purchase", { tier: t(`components.custom.pricing.tiers.${license.tier}.name`) })}
                total={total}
              />
              {includesKey && (
                <GetStartedStep done={keyDone} number={KEY_STEP_NUMBER} title={t("pages.license.setup.steps.key.title")} total={total}>
                  <GetStartedKey
                    onCopy={() => {
                      setHasCopiedKey(true)
                    }}
                  />
                </GetStartedStep>
              )}
              {CLI.SETUP_LINES.map(({ command, id }, index) => (
                <GetStartedStep
                  done={ran[id]}
                  key={id}
                  number={firstCommandNumber + index}
                  title={t(`pages.license.setup.steps.${id}.title`)}
                  total={total}
                >
                  <CommandLine isCommand value={command} />
                  <p className="text-body-sm text-pretty text-muted-foreground">
                    {t.rich(`pages.license.setup.steps.${id}.body`, REFUND_TAGS)}
                  </p>
                </GetStartedStep>
              ))}
            </ol>
          </CardContent>
        </Card>
      </section>
    )
  }
}
