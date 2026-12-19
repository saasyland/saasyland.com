import type { JSX } from "react"

import { AnimatePresence } from "motion/react"
import * as m from "motion/react-m"
import { useTranslations } from "use-intl/react"

import { EXP, EXP_FAST } from "~/src/integrations/motion/motion.constants"

import { TEXT_SEPARATOR } from "~/src/presentation/theme/typography"

import { CliPaneLabel } from "~/src/presentation/components/custom/landing-page/components/cli-pane-label"
import { CliRunCount } from "~/src/presentation/components/custom/landing-page/components/cli-run-count"

const ROW_ENTER = { opacity: 0, x: -8 }
const ROW_SETTLED = { opacity: 1, x: 0 }

const runTags = (modules: number) => ({ counter: () => <CliRunCount value={modules} /> })

export const CliRunOutput = ({ modules }: Readonly<{ modules: readonly string[] }>): JSX.Element => {
  const t = useTranslations("pages.landing.cli")

  return (
    <div className="w-full flex-1 px-4 py-6 md:px-7 md:py-7">
      <CliPaneLabel>{t("run.label")}</CliPaneLabel>

      <ul className="mt-4 grid w-fit grid-cols-2 gap-x-14 gap-y-3 text-spec text-muted-foreground">
        <AnimatePresence initial={false} mode="popLayout">
          {modules.map((name) => (
            <m.li
              animate={ROW_SETTLED}
              className="flex items-center gap-3"
              exit={ROW_ENTER}
              initial={ROW_ENTER}
              key={name}
              layout
              transition={EXP}
            >
              <span aria-hidden className="text-ring">
                ✓
              </span>
              {name}
            </m.li>
          ))}
        </AnimatePresence>
      </ul>
      <m.p className="mt-8 flex items-center gap-3 border-t border-border pt-6 text-body-sm text-foreground" layout transition={EXP_FAST}>
        <span aria-hidden className="size-1.25 shrink-0 rounded-full bg-ring" />
        <span>
          {t.rich("run.modules", { count: modules.length, ...runTags(modules.length) })}
          {TEXT_SEPARATOR}
          {t("run.green")}
        </span>
      </m.p>
    </div>
  )
}
