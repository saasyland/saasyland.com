import type { JSX } from "react"

import { createFileRoute } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { authSearchSchema } from "~/src/integrations/better-auth/auth.zod"
import { loadPageMetadata, preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { searchText } from "~/src/lib/search-params"
import { pageHead } from "~/src/lib/seo"

import { ResetPasswordForm } from "~/src/presentation/components/custom/auth/reset-password-form"
import { ResetPasswordLinkInvalid } from "~/src/presentation/components/custom/auth/reset-password-link-invalid"
import { ResetPasswordPending } from "~/src/presentation/components/custom/auth/reset-password-pending"

import { ROUTES } from "~/src/routes"

const ResetPasswordPage = (): JSX.Element => {
  const t = useTranslations("pages.auth.reset-password")

  const { error = "", token = "" } = Route.useSearch()

  const hasValidToken = error.length === 0 && token.length > 0

  return (
    <>
      <h1 className="text-headline-support text-balance text-foreground">{t("form.title")}</h1>
      <p className="mt-3 text-body text-pretty text-muted-foreground">{t("form.description")}</p>

      <div className="mt-10 flex flex-col gap-6">{hasValidToken ? <ResetPasswordForm /> : <ResetPasswordLinkInvalid />}</div>
    </>
  )
}

const NAMESPACE = "pages.auth.reset-password"

export const Route = createFileRoute("/auth/reset-password")({
  validateSearch: authSearchSchema.extend({
    error: searchText(),
    token: searchText(),
  }),
  component: ResetPasswordPage,

  loader: async ({ context }) => {
    const locale = getCurrentLocale()
    const [metadata] = await Promise.all([
      loadPageMetadata({ locale, namespace: NAMESPACE }),
      preloadNamespaces({ locale, namespaces: [NAMESPACE], queryClient: context.queryClient }),
    ])

    return { locale, metadata }
  },

  head: pageHead(ROUTES.AUTH.RESET_PASSWORD),
  pendingComponent: ResetPasswordPending,
  staticData: { namespaces: [NAMESPACE] },
})
