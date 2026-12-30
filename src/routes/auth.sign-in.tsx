import type { JSX } from "react"

import { createFileRoute } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"
import * as zod from "zod"

import { redirectIfSignedIn } from "~/src/integrations/better-auth/auth.routes"
import { authZodSchemas } from "~/src/integrations/better-auth/auth.zod"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { searchParamsZodSchemas } from "~/src/modules/_core/zod/search-params"

import { pageHead } from "~/src/lib/seo/page-head"

import { AUTH_LINK_TAGS } from "~/src/presentation/components/custom/auth/auth-link-tags"
import { OAuthButtons } from "~/src/presentation/components/custom/auth/oauth-buttons"
import { OAuthDivider } from "~/src/presentation/components/custom/auth/oauth-divider"
import { SignInForm } from "~/src/presentation/components/custom/auth/sign-in-form"
import { SignInNotice } from "~/src/presentation/components/custom/auth/sign-in-notice"
import { SignInPending } from "~/src/presentation/components/custom/auth/sign-in-pending"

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

export const Route = createFileRoute("/auth/sign-in")({
  validateSearch: zod.object({
    email: authZodSchemas.emailParam,
    error: searchParamsZodSchemas.text(),
  }),
  beforeLoad: redirectIfSignedIn,
  component: SignInPage,
  head: pageHead,
  pendingComponent: SignInPending,
  staticData: { namespace: NAMESPACES.PAGES.AUTH.SIGN_IN },
})
