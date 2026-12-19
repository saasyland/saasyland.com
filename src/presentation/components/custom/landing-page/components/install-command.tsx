import { type JSX, useState } from "react"

import { useTranslations } from "use-intl/react"

import { PACKAGE_MANAGERS, SCAFFOLD_TARGET } from "~/src/data/cli"

import { CopyButton } from "~/src/presentation/components/custom/copy-button"
import { RunnerTabs } from "~/src/presentation/components/custom/landing-page/components/runner-tabs"
import { ShellPrompt } from "~/src/presentation/components/custom/landing-page/components/shell-prompt"

export const InstallCommand = (): JSX.Element => {
  const t = useTranslations("pages.landing.hero")
  const [runner, setRunner] = useState<(typeof PACKAGE_MANAGERS)[number]>(PACKAGE_MANAGERS[0])

  const command = `${runner.exec} ${SCAFFOLD_TARGET}`

  return (
    <div>
      <RunnerTabs className="bg-background/40 px-2 py-1.5" onRunnerChange={setRunner} runner={runner.id} />
      <div className="flex items-center justify-between gap-4 border-b border-border bg-background/40 py-2 pr-2 pl-4">
        <code className="truncate font-mono text-spec text-muted-foreground">
          <ShellPrompt />
          {command}
        </code>
        <CopyButton copiedLabel={t("surface.copied")} copyLabel={t("surface.copy")} value={command} />
      </div>
    </div>
  )
}
