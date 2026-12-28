import { type JSX, useState } from "react"

import { useTranslations } from "use-intl/react"

import { CLI } from "~/src/modules/_core/constants/cli"
import type { Cli } from "~/src/modules/_core/types/cli"

import { CopyButton } from "~/src/presentation/components/custom/copy-button/copy-button"
import { RunnerTabs } from "~/src/presentation/components/custom/landing-page/runner-tabs"
import { ShellPrompt } from "~/src/presentation/components/custom/landing-page/shell-prompt"

export const InstallCommand = (): JSX.Element => {
  const t = useTranslations("pages.landing.hero")
  const [runner, setRunner] = useState<Cli["packageManager"]>(CLI.DEFAULT_PACKAGE_MANAGER)

  const command = `${runner.exec} ${CLI.RELEASE.SPEC} ${CLI.COMMAND.INIT} ${CLI.SCAFFOLD.DIR}`

  return (
    <div>
      <RunnerTabs className="bg-background/40 px-2 py-1.5" onRunnerChange={setRunner} runner={runner.id} />
      <div className="flex items-center justify-between gap-4 border-b border-border bg-background/40 py-2 pr-2 pl-4">
        <code className="truncate font-mono text-spec leading-7 text-muted-foreground">
          <ShellPrompt />
          {command}
        </code>
        <CopyButton copiedLabel={t("surface.copied")} copyLabel={t("surface.copy")} value={command} />
      </div>
    </div>
  )
}
