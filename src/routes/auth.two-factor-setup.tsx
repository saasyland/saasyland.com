import type { JSX } from "react"

import { createFileRoute } from "@tanstack/react-router"
import { ShieldCheck } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { requireStaffTwoFactorSetup } from "~/src/integrations/better-auth/auth.routes"
import { authZodSchemas } from "~/src/integrations/better-auth/auth.zod"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { listAccountsQuery } from "~/src/modules/account/use-cases/list-accounts"

import { pageHead } from "~/src/lib/seo/page-head"

import { StaffTwoFactorSetup } from "~/src/presentation/components/custom/auth/staff-two-factor-setup"
import { TwoFactorSetupPending } from "~/src/presentation/components/custom/auth/two-factor-setup-pending"

const TwoFactorSetupPage = (): JSX.Element => {
  const t = useTranslations("pages.auth.two-factor-setup")

  return (
    <>
      <span aria-hidden className="flex size-11 items-center justify-center rounded-full border border-ring/40 bg-ring/10 text-ring">
        <ShieldCheck className="size-5" strokeWidth={1.75} />
      </span>
      <h1 className="mt-6 text-headline-support text-balance text-foreground">{t("title")}</h1>
      <p className="mt-3 text-body text-pretty text-muted-foreground">{t("description")}</p>

      <div className="mt-10">
        <StaffTwoFactorSetup />
      </div>
    </>
  )
}

export const Route = createFileRoute("/auth/two-factor-setup")({
  validateSearch: authZodSchemas.authSearch,
  beforeLoad: requireStaffTwoFactorSetup,
  component: TwoFactorSetupPage,

  loader: async ({ context }) => {
    await context.queryClient.query({ ...listAccountsQuery, staleTime: "static" })
  },

  head: pageHead,
  pendingComponent: TwoFactorSetupPending,
  staticData: { namespace: NAMESPACES.PAGES.AUTH.TWO_FACTOR_SETUP },
})
