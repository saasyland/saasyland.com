import type { ComponentProps, JSX } from "react"

import { LocalizedTextField } from "~/src/presentation/components/custom/admin/localized-text-field"
import { PolarDiscountFieldError } from "~/src/presentation/components/custom/admin/products/polar-discount-field-error"

export const PolarDiscountTextField = ({
  field,
  ...props
}: Omit<ComponentProps<typeof LocalizedTextField>, "children" | "id">): JSX.Element => {
  const id = `polar-discount-${field.name}`

  return (
    <LocalizedTextField field={field} id={id} {...props}>
      <PolarDiscountFieldError field={field} fieldId={id} />
    </LocalizedTextField>
  )
}
