import type { JSX } from "react"

import { createFileRoute, redirect } from "@tanstack/react-router"
import { ShieldCheck } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { requireSignedIn } from "~/src/integrations/better-auth/auth.guards"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { accountsQuery } from "~/src/modules/account/use-cases/list-accounts"
import { needsTwoFactor } from "~/src/modules/two-factor/two-factor.utils"

import { pageHead } from "~/src/lib/seo/page-head"

import { StaffTwoFactorSetup } from "~/src/presentation/components/custom/auth/staff-two-factor-setup"
import { TwoFactorSetupPending } from "~/src/presentation/components/custom/auth/two-factor-setup-pending"

import { ROUTES } from "~/src/routes"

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
  beforeLoad: async (options) => {
    const signedIn = await requireSignedIn(options)
    if (needsTwoFactor(signedIn.session.user)) {
      return signedIn
    }

    throw redirect({ replace: true, to: ROUTES.AUTH.CALLBACK })
  },

  component: TwoFactorSetupPage,

  loader: async ({ context }) => {
    await context.queryClient.query({ ...accountsQuery, staleTime: "static" })
  },

  head: pageHead,
  pendingComponent: TwoFactorSetupPending,
  staticData: { namespace: NAMESPACES.PAGES.AUTH.TWO_FACTOR_SETUP },
})
