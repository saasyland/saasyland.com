import { type JSX, Suspense } from "react"

import { createFileRoute } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { requirePermission } from "~/src/integrations/better-auth/auth.routes"
import { polarDiscountsQuery } from "~/src/integrations/polar/polar.discounts"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { attemptAsync } from "~/src/lib/errors/result"
import { pageHead } from "~/src/lib/seo/page-head"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { AdminDiscountsPending } from "~/src/presentation/components/custom/admin/products/admin-discounts-pending"
import { NewPolarDiscountButton } from "~/src/presentation/components/custom/admin/products/new-polar-discount-button"
import { PolarDiscountGrid } from "~/src/presentation/components/custom/admin/products/polar-discount-grid"
import { PolarDiscountGridPending } from "~/src/presentation/components/custom/admin/products/polar-discount-grid-pending"
import { PageHeader } from "~/src/presentation/components/custom/page/page-header"

import { ADMIN_PAGE_CLASS } from "~/src/presentation/styles/classes/page"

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

export const Route = createFileRoute("/admin/discounts/")({
  beforeLoad: requirePermission({ product: ["read"] }),
  component: DiscountsPage,

  loader: ({ context }) => {
    void attemptAsync(() => context.queryClient.query({ ...polarDiscountsQuery, staleTime: "static" }))
  },

  head: pageHead,
  pendingComponent: AdminDiscountsPending,
  staticData: { namespace: NAMESPACES.PAGES.ADMIN.DISCOUNTS },
})
