import { type JSX, type PropsWithChildren, useId } from "react"

import { useTranslations } from "use-intl/react"

interface CliOptionGroupProps {
  readonly label: string
  readonly shared: readonly string[]
}

export const CliOptionGroup = ({ children, label, shared }: PropsWithChildren<CliOptionGroupProps>): JSX.Element => {
  const t = useTranslations("pages.landing.cli")
  const labelId = useId()

  return (
    <fieldset aria-labelledby={labelId} className="grid min-w-0 gap-1.5 sm:contents">
      <span className="text-label text-muted-foreground" id={labelId}>
        {label}
      </span>
      <div className="flex flex-wrap items-center gap-1.5">
        {children}
        {shared.map((name) => (
          <span className="text-spec text-muted-foreground" key={name}>
            {t("shared", { option: name })}
          </span>
        ))}
      </div>
    </fieldset>
  )
}
