import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { POLAR_PRODUCT_STATUS, POLAR_PRODUCT_STATUSES } from "~/src/integrations/polar/polar.constants"
import type { PolarCatalogueProduct } from "~/src/integrations/polar/polar.products"

import { OptionField } from "~/src/presentation/components/custom/admin/option-field"

const VISIBILITIES = POLAR_PRODUCT_STATUSES.filter((status) => status !== POLAR_PRODUCT_STATUS.ARCHIVED)

interface PolarProductVisibilityFieldProps {
  readonly isLocked?: boolean
  readonly onChange: (visibility: PolarCatalogueProduct["visibility"]) => void
  readonly value: PolarCatalogueProduct["visibility"]
}

export const PolarProductVisibilityField = ({ isLocked = false, ...props }: PolarProductVisibilityFieldProps): JSX.Element => {
  const t = useTranslations("pages.admin.products")

  return (
    <OptionField
      label={t("form.status")}
      options={VISIBILITIES}
      {...(isLocked && { hint: t("form.statusLocked"), isDisabled: true })}
      {...props}
    >
      {(visibility) => t(`table.statusLabels.${visibility}`)}
    </OptionField>
  )
}
