import type { JSX } from "react"

import { createFileRoute } from "@tanstack/react-router"
import { Info } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { AUTH_ERRORS, authErrorKeyFromSearch } from "~/src/integrations/better-auth/auth.errors"
import { redirectIfSignedIn } from "~/src/integrations/better-auth/auth.routes"
import { authSearchSchema } from "~/src/integrations/better-auth/auth.zod"
import { loadPageMetadata, preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { deLocalizePathname } from "~/src/integrations/use-intl/i18n.paths"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { ADMIN_NAVIGATION, APP_NAVIGATION } from "~/src/data/navigation"

import { searchText } from "~/src/lib/search-params"
import { pageHead } from "~/src/lib/seo"

import { Alert, AlertTitle } from "~/src/presentation/components/shadcn/alert"

import { AuthError } from "~/src/presentation/components/custom/auth/auth-error"
import { AUTH_LINK_TAGS } from "~/src/presentation/components/custom/auth/auth-link-tags"
import { OAuthButtons } from "~/src/presentation/components/custom/auth/oauth-buttons"
import { OAuthDivider } from "~/src/presentation/components/custom/auth/oauth-divider"
import { SignInForm } from "~/src/presentation/components/custom/auth/sign-in-form"
import { SignInPending } from "~/src/presentation/components/custom/auth/sign-in-pending"

import { ROUTES } from "~/src/routes"

const SIGNED_IN_PAGES = [...APP_NAVIGATION, ...ADMIN_NAVIGATION.flatMap(({ items }) => items)]

const QUERY_OR_HASH = /[?#]/u

type Translate = ReturnType<typeof useTranslations>

type SessionEndedMessage = (t: Translate) => string

const SESSION_ENDED: SessionEndedMessage = (t) => t("pages.auth.sign-in.sessionEnded")

const SESSION_ENDED_TO_PAGE = new Map<string, SessionEndedMessage>(
  SIGNED_IN_PAGES.map(({ label, to }) => [to, (t) => t("pages.auth.sign-in.sessionEndedTo", { page: t(label) })]),
)

const SessionEnded = ({ redirect }: { readonly redirect: string | undefined }): JSX.Element => {
  const t = useTranslations()

  const pathname = deLocalizePathname(redirect?.split(QUERY_OR_HASH)[0] ?? "")
  const message = SESSION_ENDED_TO_PAGE.get(pathname) ?? SESSION_ENDED

  return (
    <Alert role="note">
      <Info aria-hidden />
      <AlertTitle className="text-body-sm font-normal">
        <output>{message(t)}</output>
      </AlertTitle>
    </Alert>
  )
}

const SignInPage = (): JSX.Element => {
  const t = useTranslations()
  const { error, redirect } = Route.useSearch()
  const errorKey = authErrorKeyFromSearch(error)

  return (
    <>
      <h1 className="text-headline-support text-balance text-foreground">{t("pages.auth.sign-in.form.title")}</h1>
      <p className="mt-3 text-body text-pretty text-muted-foreground">{t("pages.auth.sign-in.form.description")}</p>

      <div className="mt-10 flex flex-col gap-6">
        {errorKey === AUTH_ERRORS.SESSION_EXPIRED && <SessionEnded redirect={redirect} />}
        {errorKey !== undefined && errorKey !== AUTH_ERRORS.SESSION_EXPIRED && <AuthError message={t(`auth.errors.${errorKey}`)} />}
        <OAuthButtons />
        <OAuthDivider />
        <SignInForm />
      </div>

      <p className="mt-10 text-body-sm text-muted-foreground">{t.rich("pages.auth.sign-in.form.noAccount", AUTH_LINK_TAGS)}</p>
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
