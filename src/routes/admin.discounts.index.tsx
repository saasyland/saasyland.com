import { type JSX, Suspense } from "react"

import { noop } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import type { Permission } from "~/src/integrations/better-auth/auth.access"
import { requirePermission } from "~/src/integrations/better-auth/auth.routes"
import { loadPageMetadata, preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { polarDiscountsQuery } from "~/src/lib/polar-discounts"
import { pageHead } from "~/src/lib/seo"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { AdminPageHeader } from "~/src/presentation/components/custom/admin/admin-page-header"
import { AdminDiscountsPending, PolarDiscountGridPending } from "~/src/presentation/components/custom/admin/products-pending"
import { NewPolarDiscountButton } from "~/src/presentation/components/custom/admin/products/polar-discount-dialog"
import { PolarDiscountGrid } from "~/src/presentation/components/custom/admin/products/polar-discount-grid"

import { ROUTES } from "~/src/routes"

const DiscountsPage = (): JSX.Element => {
  const t = useTranslations("pages.admin.discounts")

  return (
    <div className="flex w-full animate-in flex-col space-y-8 duration-500 fade-in-50">
      <AdminPageHeader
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

const PERMISSION: Permission = { product: ["read"] }

export const Route = createFileRoute("/admin/discounts/")({
  beforeLoad: requirePermission(PERMISSION),
  component: DiscountsPage,
  loader: async ({ context }) => {
    const locale = getCurrentLocale()
    void context.queryClient.query({ ...polarDiscountsQuery, staleTime: "static" }).catch(noop)
    const [metadata] = await Promise.all([
      loadPageMetadata({ locale, namespace: NAMESPACE }),
      preloadNamespaces({ locale, namespaces: [NAMESPACE], queryClient: context.queryClient }),
    ])
    return { locale, metadata }
  },
  head: pageHead(ROUTES.ADMIN.DISCOUNTS),
  pendingComponent: AdminDiscountsPending,
  staticData: { namespaces: [NAMESPACE], permission: PERMISSION },
})
