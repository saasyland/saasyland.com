import type { JSX } from "react"

import { createFileRoute } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { authZodSchemas } from "~/src/integrations/better-auth/auth.zod"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { searchParamsZodSchemas } from "~/src/modules/_core/zod/search-params"

import { pageHead } from "~/src/lib/seo/page-head"

import { ResetPasswordForm } from "~/src/presentation/components/custom/auth/reset-password-form"
import { ResetPasswordLinkInvalid } from "~/src/presentation/components/custom/auth/reset-password-link-invalid"
import { ResetPasswordPending } from "~/src/presentation/components/custom/auth/reset-password-pending"

const ResetPasswordPage = (): JSX.Element => {
  const t = useTranslations("pages.auth.reset-password")

  const { error, token } = Route.useSearch()

  const hasValidToken = !error && Boolean(token)

  return (
    <>
      <h1 className="text-headline-support text-balance text-foreground">{t("form.title")}</h1>
      <p className="mt-3 text-body text-pretty text-muted-foreground">{t("form.description")}</p>

      <div className="mt-10 flex flex-col gap-6">{hasValidToken ? <ResetPasswordForm /> : <ResetPasswordLinkInvalid />}</div>
    </>
  )
}

export const Route = createFileRoute("/auth/reset-password")({
  validateSearch: authZodSchemas.authSearch.extend({
    error: searchParamsZodSchemas.text(),
    token: searchParamsZodSchemas.text(),
  }),
  component: ResetPasswordPage,

  head: pageHead,
  pendingComponent: ResetPasswordPending,
  staticData: { namespace: NAMESPACES.PAGES.AUTH.RESET_PASSWORD },
})
