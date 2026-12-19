import type { JSX, PropsWithChildren, ReactNode } from "react"

import { SETTINGS_ROW_CLASS } from "~/src/presentation/theme/settings"

import { Field, FieldContent, FieldDescription, FieldTitle } from "~/src/presentation/components/shadcn/field"

interface AccountSummaryRowProps extends PropsWithChildren {
  readonly description: string
  readonly title: string
  readonly value?: ReactNode
}

export const AccountSummaryRow = ({ children, description, title, value }: AccountSummaryRowProps): JSX.Element => (
  <Field className={SETTINGS_ROW_CLASS} orientation="responsive">
    <FieldContent>
      <FieldTitle>
        <h3>{title}</h3>
      </FieldTitle>
      <FieldDescription>{description}</FieldDescription>
      {children}
    </FieldContent>
    {value}
  </Field>
)
