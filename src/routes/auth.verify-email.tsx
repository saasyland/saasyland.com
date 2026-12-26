import type { JSX } from "react"

import { createFileRoute, redirect } from "@tanstack/react-router"
import * as zod from "zod"

import { redirectIfVerified } from "~/src/integrations/better-auth/auth.routes"
import { authSearchSchema } from "~/src/integrations/better-auth/auth.zod"
import { loadPageMetadata, preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { readUnverifiedJwtPayload } from "~/src/lib/crypto/jwt"
import { searchFlag, searchText } from "~/src/lib/http/search-params"
import { pageHead } from "~/src/lib/seo/seo"

import { VerifyEmailForm } from "~/src/presentation/components/custom/auth/verify-email-form"
import { VerifyEmailHeading } from "~/src/presentation/components/custom/auth/verify-email-heading"
import { VerifyEmailPending } from "~/src/presentation/components/custom/auth/verify-email-pending"

import { ROUTES } from "~/src/routes"

const VerifyEmailPage = (): JSX.Element => (
  <>
    <VerifyEmailHeading />
    <VerifyEmailForm />
  </>
)

const NAMESPACE = "pages.auth.verify-email"

const tokenPayloadSchema = zod.object({ email: zod.email() })

export const Route = createFileRoute("/auth/verify-email")({
  validateSearch: authSearchSchema.extend({
    email: searchText(),
    error: searchText(),
    token: searchText(),
    unverified: searchFlag(),
    verified: searchFlag(),
  }),

  beforeLoad: async (context) => {
    const { buildLocation, preload, search } = context
    if (preload) {
      return
    }

    const { token = "" } = search
    if (token !== "") {
      const email = readUnverifiedJwtPayload({ token, schema: tokenPayloadSchema })?.email
      const verified = buildLocation({
        search: { email, redirect: search.redirect, verified: true },
        to: ROUTES.AUTH.VERIFY_EMAIL,
      })
      const query = new URLSearchParams({ callbackURL: verified.publicHref, token })
      throw redirect({ href: `${ROUTES.API.AUTH.VERIFY_EMAIL}?${query}`, reloadDocument: true, replace: true })
    }

    await redirectIfVerified(context)
  },

  component: VerifyEmailPage,

  loader: async ({ context }) => {
    const locale = getCurrentLocale()
    const [metadata] = await Promise.all([
      loadPageMetadata({ locale, namespace: NAMESPACE }),
      preloadNamespaces({ locale, namespaces: [NAMESPACE], queryClient: context.queryClient }),
    ])

    return { locale, metadata }
  },

  head: pageHead(ROUTES.AUTH.VERIFY_EMAIL),
  pendingComponent: VerifyEmailPending,
  staticData: { namespaces: [NAMESPACE] },
})
