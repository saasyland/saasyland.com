import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { PolarCatalogueProduct } from "~/src/integrations/polar/polar.products"

import { usePolarProductText } from "~/src/hooks/use-polar-product-text"

export const PolarProductLicenseKeys = ({ licenseKeys }: Readonly<Pick<PolarCatalogueProduct, "licenseKeys">>): JSX.Element => {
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
