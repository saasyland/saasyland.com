import type { JSX } from "react"

import { createFileRoute } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { authZodSchemas } from "~/src/integrations/better-auth/auth.zod"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { pageHead } from "~/src/lib/seo/page-head"

import { TwoFactorForm } from "~/src/presentation/components/custom/auth/two-factor-form"
import { TwoFactorPending } from "~/src/presentation/components/custom/auth/two-factor-pending"

const TwoFactorPage = (): JSX.Element => {
  const t = useTranslations("pages.auth.two-factor")

  return (
    <>
      <h1 className="text-headline-support text-balance text-foreground">{t("form.title")}</h1>
      <p className="mt-3 text-body text-pretty text-muted-foreground">{t("form.description")}</p>

      <div className="mt-10 flex flex-col gap-6">
        <TwoFactorForm />
      </div>
    </>
  )
}

export const Route = createFileRoute("/auth/two-factor")({
  validateSearch: authZodSchemas.authSearch,
  component: TwoFactorPage,

  head: pageHead,
  pendingComponent: TwoFactorPending,
  staticData: { namespace: NAMESPACES.PAGES.AUTH.TWO_FACTOR },
})
