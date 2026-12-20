import type { ComponentProps, JSX } from "react"

import { LocalizedTextField } from "~/src/presentation/components/custom/admin/localized-text-field"
import { PolarProductFieldError } from "~/src/presentation/components/custom/admin/products/polar-product-field-error"

export const PolarProductTextField = ({
  field,
  ...props
}: Omit<ComponentProps<typeof LocalizedTextField>, "children" | "id">): JSX.Element => {
  const id = `polar-product-${field.name}`

  return (
    <LocalizedTextField field={field} id={id} {...props}>
      <PolarProductFieldError field={field} fieldId={id} />
    </LocalizedTextField>
  )
}
