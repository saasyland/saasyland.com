import type { ComponentProps, JSX } from "react"

import { useTranslations } from "use-intl/react"

import { CopyButton } from "~/src/presentation/components/custom/copy-button/copy-button"

interface CommandLineProps extends Pick<ComponentProps<typeof CopyButton>, "onCopy" | "value"> {
  readonly isCommand: boolean
}

export const CommandLine = ({ isCommand, ...props }: CommandLineProps): JSX.Element => {
  const t = useTranslations("pages.license.copy")

  const copyLabel = isCommand ? t("command", { command: props.value }) : t("key")

  return (
    <div className="flex min-w-0 items-center justify-between gap-3 rounded-md border border-border bg-muted/40 py-1.5 pr-1.5 pl-3">
      <code className="min-w-0 font-mono text-sm wrap-break-word text-foreground select-all">
        {isCommand && (
          <span aria-hidden className="mr-2 text-muted-foreground/60 select-none">
            $
          </span>
        )}
        {props.value}
      </code>
      <CopyButton copiedLabel={t("copied")} copyLabel={copyLabel} {...props} />
    </div>
  )
}
