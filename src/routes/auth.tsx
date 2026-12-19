import type { JSX } from "react"

import { Link, Outlet, createFileRoute, useMatch } from "@tanstack/react-router"
import { ArrowLeft } from "lucide-react"
import { useFormatter, useTranslations } from "use-intl/react"

import { SessionTimeZoneProvider } from "~/src/providers/session-time-zone-provider"

import { preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { CURRENCY_FORMAT } from "~/src/modules/_core/constants/pricing"
import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"

import { AUTH_COST_PER_USER } from "~/src/data/marketing"

import { AUTH_ASSURANCES, AuthPending } from "~/src/presentation/components/custom/auth/auth-pending"
import { WithdrawalLink } from "~/src/presentation/components/custom/withdrawal-link"
import { Wordmark } from "~/src/presentation/components/custom/wordmark"

import { ROUTES } from "~/src/routes"

const AuthLayout = (): JSX.Element => {
  const t = useTranslations()
  const format = useFormatter()
  const isSignUp = useMatch({ from: ROUTES.AUTH.SIGN_UP, shouldThrow: false }) !== undefined
  const isVerifyEmail = useMatch({ from: ROUTES.AUTH.VERIFY_EMAIL, shouldThrow: false }) !== undefined

  return (
    <SessionTimeZoneProvider>
      <div className="dark grid min-h-svh grid-cols-[minmax(0,var(--form-width))] grid-rows-[auto_1fr] justify-center bg-background px-(--gutter) text-foreground [--form-width:--spacing(105)] [--gutter:--spacing(6)] md:[--gutter:--spacing(10)] lg:grid-cols-2 lg:px-0">
        <header className="relative z-10 col-span-full row-start-1 flex h-header-bar items-center justify-between gap-6 lg:grid lg:grid-cols-subgrid lg:px-(--gutter)">
          <Link
            className="flex h-11 items-center justify-self-start rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
            to={ROUTES.HOME}
          >
            <Wordmark />
          </Link>

          <Link
            className="group inline-flex h-11 items-center gap-2 justify-self-end text-body-sm font-medium text-muted-foreground transition-colors duration-200 ease-exp hover:text-foreground"
            to={ROUTES.HOME}
          >
            <ArrowLeft
              aria-hidden
              className="size-4 transition-transform duration-200 ease-exp group-hover:-translate-x-0.5 motion-reduce:transform-none motion-reduce:transition-none"
              strokeWidth={1.5}
            />
            {t("auth.layout.website")}
          </Link>
        </header>

        <aside className="relative hidden overflow-hidden border-r border-border px-(--gutter) lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:grid lg:grid-rows-subgrid">
          <div aria-hidden className="field-grid pointer-events-none absolute inset-0" />

          <div className="relative row-start-2 flex flex-col justify-between gap-12 py-12">
            <p className="max-w-md text-display-gate text-balance text-foreground">
              {t(isSignUp || isVerifyEmail ? "auth.gate.signUpHeadline" : "auth.gate.headline")}
            </p>

            <ul className="flex flex-col gap-5">
              {AUTH_ASSURANCES.map((id) => (
                <li className="flex items-start gap-3" key={id}>
                  <span aria-hidden className="mt-2 size-1.25 shrink-0 rounded-full bg-ring" />
                  <span className="text-spec text-muted-foreground">
                    {t(`auth.gate.assurances.${id}`, {
                      authCost: format.number(AUTH_COST_PER_USER, CURRENCY_FORMAT),
                      coverageThreshold: REPOSITORY_FACTS.coverageThreshold,
                    })}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </aside>

        <main className="relative row-start-2 flex flex-col items-center py-12 lg:col-start-2 lg:px-(--gutter)">
          <div className="flex w-full max-w-(--form-width) flex-col">
            <Outlet />
          </div>
          <WithdrawalLink className="mt-auto w-full max-w-(--form-width) pt-10 lg:absolute lg:bottom-3 lg:left-1/2 lg:mt-0 lg:-translate-x-1/2 lg:pt-0" />
        </main>
      </div>
    </SessionTimeZoneProvider>
  )
}

const NAMESPACES = ["auth.errors", "auth.form", "auth.gate", "auth.layout", "auth.oauth", "auth.security", "auth.validations"] as const

export const Route = createFileRoute("/auth")({
  component: AuthLayout,
  loader: ({ context }) => preloadNamespaces({ locale: getCurrentLocale(), namespaces: NAMESPACES, queryClient: context.queryClient }),
  pendingComponent: AuthPending,
  staticData: { namespaces: NAMESPACES },
})
