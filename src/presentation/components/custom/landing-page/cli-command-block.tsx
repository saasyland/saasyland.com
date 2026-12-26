import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { CopyButton } from "~/src/presentation/components/custom/copy-button/copy-button"
import { CliPaneLabel } from "~/src/presentation/components/custom/landing-page/cli-pane-label"
import { ShellPrompt } from "~/src/presentation/components/custom/landing-page/shell-prompt"

export const CliCommandBlock = ({ lines }: Readonly<{ lines: readonly string[] }>): JSX.Element => {
  const t = useTranslations("pages.landing.cli")

  return (
    <div className="flex-1 px-4 py-6 md:px-7 md:py-7">
      <div className="flex items-center justify-between gap-4">
        <CliPaneLabel className="leading-7">{t("commandLabel")}</CliPaneLabel>
        <CopyButton copiedLabel={t("copied")} copyLabel={t("copy")} value={lines.join(" \\\n  ")} />
      </div>
      <code className="mt-4 block font-mono text-spec leading-relaxed">
        <ShellPrompt />
        {lines.map((line, index) => (
          <span
            className={cn("whitespace-pre-wrap", { "block pl-6 text-muted-foreground": index > 0, "text-foreground": index <= 0 })}
            key={line}
          >
            {line}
            {index < lines.length - 1 ? " \\" : ""}
          </span>
        ))}
      </code>
    </div>
  )
}
