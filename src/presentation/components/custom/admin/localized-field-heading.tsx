import type { ComponentProps, JSX, PropsWithChildren } from "react"

import { FieldLabel } from "~/src/presentation/components/shadcn/field"

interface LocalizedFieldHeadingProps extends Readonly<PropsWithChildren<Pick<ComponentProps<"input">, "lang">>> {
  readonly fieldId: string
}

export const LocalizedFieldHeading = ({ children, fieldId, lang }: LocalizedFieldHeadingProps): JSX.Element => (
  <div className="flex items-center justify-between gap-3">
    <FieldLabel htmlFor={fieldId}>{children}</FieldLabel>
    {Boolean(lang) && (
      <span className="font-mono text-spec text-muted-foreground" id={`${fieldId}-language`}>
        {lang}
      </span>
    )}
  </div>
)
