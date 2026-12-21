import type { ComponentProps, JSX, ReactNode } from "react"

import { Field, FieldContent, FieldDescription, FieldTitle } from "~/src/presentation/components/shadcn/field"

import { SETTINGS_ROW_CLASS } from "~/src/presentation/components/custom/settings/settings-styles"

interface AccountSummaryRowProps extends Omit<ComponentProps<typeof Field>, "title"> {
  readonly description: string
  readonly title: string
  readonly value?: ReactNode
}

export const AccountSummaryRow = ({ children, description, title, value, ...props }: AccountSummaryRowProps): JSX.Element => (
  <Field className={SETTINGS_ROW_CLASS} orientation="responsive" {...props}>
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
