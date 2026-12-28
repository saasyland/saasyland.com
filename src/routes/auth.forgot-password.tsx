import type { JSX } from "react"

import { createFileRoute } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { authZodSchemas } from "~/src/integrations/better-auth/auth.zod"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { searchParamsZodSchemas } from "~/src/modules/_core/zod/search-params"

import { pageHead } from "~/src/lib/seo/page-head"

import { AUTH_LINK_TAGS } from "~/src/presentation/components/custom/auth/auth-link-tags"
import { ForgotPasswordForm } from "~/src/presentation/components/custom/auth/forgot-password-form"
import { ForgotPasswordPending } from "~/src/presentation/components/custom/auth/forgot-password-pending"

const ForgotPasswordPage = (): JSX.Element => {
  const t = useTranslations("pages.auth.forgot-password")

  return (
    <>
      <h1 className="text-headline-support text-balance text-foreground">{t("form.title")}</h1>
      <p className="mt-3 text-body text-pretty text-muted-foreground">{t("form.description")}</p>

      <div className="mt-10 flex flex-col gap-6">
        <ForgotPasswordForm />
      </div>

      <p className="mt-10 text-body-sm text-muted-foreground">{t.rich("form.rememberPassword", AUTH_LINK_TAGS)}</p>
    </>
  )
}

export const Route = createFileRoute("/auth/forgot-password")({
  validateSearch: authZodSchemas.authSearch.extend({
    email: searchParamsZodSchemas.text(),
  }),
  component: ForgotPasswordPage,

  head: pageHead,
  pendingComponent: ForgotPasswordPending,
  staticData: { namespace: NAMESPACES.PAGES.AUTH.FORGOT_PASSWORD },
})
