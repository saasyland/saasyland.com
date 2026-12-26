import { type JSX, Suspense } from "react"

import { createFileRoute } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { requirePermission } from "~/src/integrations/better-auth/auth.routes"
import { polarProductsQuery } from "~/src/integrations/polar/polar.products"
import { loadPageMetadata, preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { productSalesQuery } from "~/src/modules/order/use-cases/get-product-sales"

import { attemptAsync } from "~/src/lib/errors/result"
import { pageHead } from "~/src/lib/seo/seo"

import { AdminProductsPending } from "~/src/presentation/components/custom/admin/products/admin-products-pending"
import { NewPolarProductButton } from "~/src/presentation/components/custom/admin/products/new-polar-product-button"
import { PolarProductGrid } from "~/src/presentation/components/custom/admin/products/polar-product-grid"
import { PolarProductGridPending } from "~/src/presentation/components/custom/admin/products/polar-product-grid-pending"
import { PageHeader } from "~/src/presentation/components/custom/page/page-header"

import { ADMIN_PAGE_CLASS } from "~/src/presentation/styles/classes/page"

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

export const Route = createFileRoute("/admin/products/")({
  beforeLoad: requirePermission({ order: ["read"], product: ["read"] }),
  component: ProductsPage,

  loader: async ({ context }) => {
    const locale = getCurrentLocale()
    void attemptAsync(() => context.queryClient.query({ ...polarProductsQuery, staleTime: "static" }))
    void attemptAsync(() => context.queryClient.query({ ...productSalesQuery, staleTime: "static" }))
    const [metadata] = await Promise.all([
      loadPageMetadata({ locale, namespace: NAMESPACE }),
      preloadNamespaces({ locale, namespaces: [NAMESPACE], queryClient: context.queryClient }),
    ])

    return { locale, metadata }
  },

  head: pageHead(ROUTES.ADMIN.PRODUCTS),
  pendingComponent: AdminProductsPending,
  staticData: { namespaces: [NAMESPACE] },
})
