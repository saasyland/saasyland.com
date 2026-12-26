import type { JSX } from "react"

import { createFileRoute } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { redirectIfSignedIn } from "~/src/integrations/better-auth/auth.routes"
import { authSearchSchema } from "~/src/integrations/better-auth/auth.zod"
import { loadPageMetadata, preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { searchText } from "~/src/lib/http/search-params"
import { pageHead } from "~/src/lib/seo/seo"

import { AUTH_LINK_TAGS } from "~/src/presentation/components/custom/auth/auth-link-tags"
import { OAuthButtons } from "~/src/presentation/components/custom/auth/oauth-buttons"
import { OAuthDivider } from "~/src/presentation/components/custom/auth/oauth-divider"
import { SignInForm } from "~/src/presentation/components/custom/auth/sign-in-form"
import { SignInNotice } from "~/src/presentation/components/custom/auth/sign-in-notice"
import { SignInPending } from "~/src/presentation/components/custom/auth/sign-in-pending"

import { ROUTES } from "~/src/routes"

const SignInPage = (): JSX.Element => {
  const t = useTranslations("pages.auth.sign-in")

  return (
    <>
      <h1 className="text-headline-support text-balance text-foreground">{t("form.title")}</h1>
      <p className="mt-3 text-body text-pretty text-muted-foreground">{t("form.description")}</p>

      <div className="mt-10 flex flex-col gap-6">
        <SignInNotice />
        <OAuthButtons />
        <OAuthDivider />
        <SignInForm />
      </div>

      <p className="mt-10 text-body-sm text-muted-foreground">{t.rich("form.noAccount", AUTH_LINK_TAGS)}</p>
    </>
  )
}

const NAMESPACE = "pages.auth.sign-in"

export const Route = createFileRoute("/auth/sign-in")({
  validateSearch: authSearchSchema.extend({
    email: searchText(),
    error: searchText(),
  }),
  beforeLoad: redirectIfSignedIn,
  component: SignInPage,

  loader: async ({ context }) => {
    const locale = getCurrentLocale()
    const [metadata] = await Promise.all([
      loadPageMetadata({ locale, namespace: NAMESPACE }),
      preloadNamespaces({ locale, namespaces: [NAMESPACE], queryClient: context.queryClient }),
    ])

    return { locale, metadata }
  },

  head: pageHead(ROUTES.AUTH.SIGN_IN),
  pendingComponent: SignInPending,
  staticData: { namespaces: [NAMESPACE] },
})
