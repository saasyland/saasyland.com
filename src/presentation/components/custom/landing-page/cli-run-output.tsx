import type { JSX } from "react"

import { AnimatePresence } from "motion/react"
import * as m from "motion/react-m"
import { useTranslations } from "use-intl/react"

import { MOTION } from "~/src/integrations/motion/motion.constants"

import { TEXT } from "~/src/modules/_core/constants/text"

import { CliPaneLabel } from "~/src/presentation/components/custom/landing-page/cli-pane-label"
import { cliRunTags } from "~/src/presentation/components/custom/landing-page/cli-run-tags"

const ROW_HIDDEN = { opacity: 0, x: -8 }

export const CliRunOutput = ({ modules }: Readonly<{ modules: readonly string[] }>): JSX.Element => {
  const t = useTranslations("pages.landing.cli")

  return (
    <div className="w-full flex-1 px-4 py-6 md:px-7 md:py-7">
      <CliPaneLabel>{t("run.label")}</CliPaneLabel>

      <ul className="mt-4 grid w-fit grid-cols-2 gap-x-14 gap-y-3 text-spec text-muted-foreground">
        <AnimatePresence initial={false} mode="popLayout">
          {modules.map((name) => (
            <m.li
              animate={{ opacity: 1, x: 0 }}
              className="flex items-center gap-3"
              exit={ROW_HIDDEN}
              initial={ROW_HIDDEN}
              key={name}
              layout
              transition={MOTION.EXP}
            >
              <span aria-hidden className="text-ring">
                ✓
              </span>
              {name}
            </m.li>
          ))}
        </AnimatePresence>
      </ul>
      <m.p
        className="mt-8 flex items-center gap-3 border-t border-border pt-6 text-body-sm text-foreground"
        layout
        transition={MOTION.EXP_FAST}
      >
        <span aria-hidden className="size-1.25 shrink-0 rounded-full bg-ring" />
        <span>
          {t.rich("run.modules", { count: modules.length, ...cliRunTags(modules.length) })}
          {TEXT.SEPARATOR}
          {t("run.green")}
        </span>
      </m.p>
    </div>
  )
}
