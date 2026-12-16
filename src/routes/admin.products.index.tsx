import { type JSX, Suspense } from "react"

import { noop } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import type { Permission } from "~/src/integrations/better-auth/auth.access"
import { requirePermission } from "~/src/integrations/better-auth/auth.routes"
import { polarProductsQuery } from "~/src/integrations/polar/polar.products"
import { loadPageMetadata, preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { productSalesQuery } from "~/src/modules/order/use-cases/get-product-sales"

import { ADMIN_PAGE_CLASS } from "~/src/presentation/theme/layout"

import { pageHead } from "~/src/lib/seo"

import { AdminProductsPending, PolarProductGridPending } from "~/src/presentation/components/custom/admin/products-pending"
import { NewPolarProductButton } from "~/src/presentation/components/custom/admin/products/polar-product-dialog"
import { PolarProductGrid } from "~/src/presentation/components/custom/admin/products/polar-product-grid"
import { PageHeader } from "~/src/presentation/components/custom/page-header"

import { ROUTES } from "~/src/routes"

const ProductsPage = (): JSX.Element => {
  const t = useTranslations("pages.admin.products")

  return (
    <div className={ADMIN_PAGE_CLASS}>
      <PageHeader actions={<NewPolarProductButton />} description={t("description")} title={t("title")} />

      <Suspense fallback={<PolarProductGridPending />}>
        <PolarProductGrid />
      </Suspense>
    </div>
  )
}

const NAMESPACE = "pages.admin.products"

const PERMISSION: Permission = { order: ["read"], product: ["read"] }

export const Route = createFileRoute("/admin/products/")({
  beforeLoad: requirePermission(PERMISSION),
  component: ProductsPage,

  loader: async ({ context }) => {
    const locale = getCurrentLocale()
    void context.queryClient.query({ ...polarProductsQuery, staleTime: "static" }).catch(noop)
    void context.queryClient.query({ ...productSalesQuery, staleTime: "static" }).catch(noop)
    const [metadata] = await Promise.all([
      loadPageMetadata({ locale, namespace: NAMESPACE }),
      preloadNamespaces({ locale, namespaces: [NAMESPACE], queryClient: context.queryClient }),
    ])

    return { locale, metadata }
  },

  head: pageHead(ROUTES.ADMIN.PRODUCTS),
  pendingComponent: AdminProductsPending,
  staticData: { namespaces: [NAMESPACE], permission: PERMISSION },
})
