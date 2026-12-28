import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { Polar } from "~/src/integrations/polar/polar.types"

import { usePolarProductText } from "~/src/hooks/admin/use-polar-product-text"

export const PolarProductLicenseKeys = ({ licenseKeys }: Readonly<Pick<Polar["catalogueProduct"], "licenseKeys">>): JSX.Element => {
  const t = useTranslations("pages.admin.products.table")

  const { licenseKeyText } = usePolarProductText()

  if (licenseKeys.length === 0) {
    return <span className="text-sm text-muted-foreground">{t("noLicenseKey")}</span>
  }

  return (
    <ul className="flex min-w-0 flex-col text-sm text-foreground">
      {licenseKeys.map((licenseKey) => (
        <li className="truncate" key={licenseKey.id}>
          {licenseKeyText(licenseKey)}
        </li>
      ))}
    </ul>
  )
}
