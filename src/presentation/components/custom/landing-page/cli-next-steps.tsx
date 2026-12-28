import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { CLI } from "~/src/modules/_core/constants/cli"

import { CliPaneLabel } from "~/src/presentation/components/custom/landing-page/cli-pane-label"
import { ShellPrompt } from "~/src/presentation/components/custom/landing-page/shell-prompt"

export const CliNextSteps = ({ dev }: Readonly<{ dev: string }>): JSX.Element => {
  const t = useTranslations("pages.landing.cli")

  return (
    <div className="w-full flex-1 px-4 py-6 md:px-7 md:py-7">
      <CliPaneLabel>{t("nextLabel")}</CliPaneLabel>
      <code className="mt-4 block font-mono text-spec leading-relaxed text-muted-foreground">
        <span className="block">
          <ShellPrompt />
          {`cd ${CLI.SCAFFOLD.DIR}`}
        </span>
        <span className="block">
          <ShellPrompt />
          {dev}
        </span>
        <span className="mt-2 block text-muted-foreground">
          <span aria-hidden className="mr-2 select-none">
            →
          </span>
          {CLI.SCAFFOLD.DEV_URL}
        </span>
      </code>
    </div>
  )
}
