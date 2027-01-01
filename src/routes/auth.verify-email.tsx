import type { JSX } from "react"

import { createFileRoute, redirect } from "@tanstack/react-router"
import * as zod from "zod"

import { authZodSchemas } from "~/src/integrations/better-auth/auth.zod"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { searchParamsZodSchemas } from "~/src/modules/_core/zod/search-params"
import { currentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { readUnverifiedJwtPayload } from "~/src/lib/crypto/jwt"
import { pageHead } from "~/src/lib/seo/page-head"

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

export const Route = createFileRoute("/auth/verify-email")({
  validateSearch: zod.object({
    email: authZodSchemas.emailParam,
    error: searchParamsZodSchemas.text(),
    token: searchParamsZodSchemas.text(),
    unverified: searchParamsZodSchemas.flag(),
    verified: searchParamsZodSchemas.flag(),
  }),

  beforeLoad: async ({ buildLocation, context: { queryClient }, preload, search }) => {
    if (preload) {
      return
    }

    const { token } = search
    if (token) {
      const email = readUnverifiedJwtPayload({ schema: authZodSchemas.emailForm, token })?.email
      const verified = buildLocation({ search: { email, verified: true }, to: ROUTES.AUTH.VERIFY_EMAIL })
      const query = new URLSearchParams({ callbackURL: verified.publicHref, token })
      throw redirect({ href: `${ROUTES.API.AUTH.VERIFY_EMAIL}?${query}`, reloadDocument: true, replace: true })
    }

    const session = await queryClient.query(currentSessionQuery)
    if (session?.user.emailVerified) {
      throw redirect({ replace: true, to: ROUTES.AUTH.CALLBACK })
    }
  },

  component: VerifyEmailPage,
  head: pageHead,
  pendingComponent: VerifyEmailPending,
  staticData: { namespace: NAMESPACES.PAGES.AUTH.VERIFY_EMAIL },
})
