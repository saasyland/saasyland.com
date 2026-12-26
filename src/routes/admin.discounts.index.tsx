import { type JSX, Suspense } from "react"

import { createFileRoute } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { requirePermission } from "~/src/integrations/better-auth/auth.routes"
import { polarDiscountsQuery } from "~/src/integrations/polar/polar.discounts"
import { loadPageMetadata, preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { attemptAsync } from "~/src/lib/errors/result"
import { pageHead } from "~/src/lib/seo/seo"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { AdminDiscountsPending } from "~/src/presentation/components/custom/admin/products/admin-discounts-pending"
import { NewPolarDiscountButton } from "~/src/presentation/components/custom/admin/products/new-polar-discount-button"
import { PolarDiscountGrid } from "~/src/presentation/components/custom/admin/products/polar-discount-grid"
import { PolarDiscountGridPending } from "~/src/presentation/components/custom/admin/products/polar-discount-grid-pending"
import { PageHeader } from "~/src/presentation/components/custom/page/page-header"

import { ADMIN_PAGE_CLASS } from "~/src/presentation/styles/classes/page"

import { ROUTES } from "~/src/routes"

const DiscountsPage = (): JSX.Element => {
  const t = useTranslations("pages.admin.discounts")

  return (
    <div className={ADMIN_PAGE_CLASS}>
      <PageHeader
        actions={
          <Suspense fallback={<Skeleton className="h-10 w-44 rounded-md" />}>
            <NewPolarDiscountButton />
          </Suspense>
        }
        description={t("description")}
        title={t("title")}
      />

      <Suspense fallback={<PolarDiscountGridPending />}>
        <PolarDiscountGrid />
      </Suspense>
    </div>
  )
}

const NAMESPACE = "pages.admin.discounts"

export const Route = createFileRoute("/admin/discounts/")({
  beforeLoad: requirePermission({ product: ["read"] }),
  component: DiscountsPage,

  loader: async ({ context }) => {
    const locale = getCurrentLocale()
    void attemptAsync(() => context.queryClient.query({ ...polarDiscountsQuery, staleTime: "static" }))
    const [metadata] = await Promise.all([
      loadPageMetadata({ locale, namespace: NAMESPACE }),
      preloadNamespaces({ locale, namespaces: [NAMESPACE], queryClient: context.queryClient }),
    ])

    return { locale, metadata }
  },

  head: pageHead(ROUTES.ADMIN.DISCOUNTS),
  pendingComponent: AdminDiscountsPending,
  staticData: { namespaces: [NAMESPACE] },
})
