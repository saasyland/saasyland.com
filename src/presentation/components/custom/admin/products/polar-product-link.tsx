import type { JSX } from "react"

import { ExternalLink } from "lucide-react"
import { Link } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import type { PolarCatalogueProduct } from "~/src/integrations/polar/polar.products"

export const PolarProductLink = ({ product }: { readonly product: PolarCatalogueProduct }): JSX.Element => {
  const t = useTranslations("pages.admin.products.table")

  return (
    <Link
      aria-label={t("openInPolar", { product: product.name })}
      className="inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-sm font-mono text-spec text-foreground underline-offset-4 outline-none hover:underline data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-ring data-focus-visible:outline-solid"
      href={product.polarUrl}
      rel="noreferrer"
      target="_blank"
    >
      <span className="truncate">{product.id}</span>
      <ExternalLink aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
    </Link>
  )
}
