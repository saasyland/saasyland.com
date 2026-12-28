import type { JSX } from "react"

import { createFileRoute } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { redirectIfSignedIn } from "~/src/integrations/better-auth/auth.routes"
import { authZodSchemas } from "~/src/integrations/better-auth/auth.zod"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { pageHead } from "~/src/lib/seo/page-head"

import { AUTH_LINK_TAGS } from "~/src/presentation/components/custom/auth/auth-link-tags"
import { OAuthButtons } from "~/src/presentation/components/custom/auth/oauth-buttons"
import { OAuthDivider } from "~/src/presentation/components/custom/auth/oauth-divider"
import { SignUpConsent } from "~/src/presentation/components/custom/auth/sign-up-consent"
import { SignUpForm } from "~/src/presentation/components/custom/auth/sign-up-form"
import { SignUpIntro } from "~/src/presentation/components/custom/auth/sign-up-intro"
import { SignUpPending } from "~/src/presentation/components/custom/auth/sign-up-pending"

const SignUpPage = (): JSX.Element => {
  const t = useTranslations("pages.auth.sign-up")

  return (
    <>
      <h1 className="text-headline-support text-balance text-foreground">{t("form.title")}</h1>
      <SignUpIntro />

      <div className="mt-10 flex flex-col gap-6">
        <OAuthButtons />
        <OAuthDivider />
        <SignUpForm />
        <SignUpConsent />
      </div>

      <p className="mt-10 text-body-sm text-muted-foreground">{t.rich("form.hasAccount", AUTH_LINK_TAGS)}</p>
    </>
  )
}

export const Route = createFileRoute("/auth/sign-up")({
  validateSearch: authZodSchemas.authSearch,
  beforeLoad: redirectIfSignedIn,
  component: SignUpPage,

  head: pageHead,
  pendingComponent: SignUpPending,
  staticData: { namespace: NAMESPACES.PAGES.AUTH.SIGN_UP },
})
