import type { JSX } from "react"

import { IntlProvider } from "use-intl"
import { describe, expect, it } from "vite-plus/test"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { LICENSE } from "~/src/modules/license/license.constants"

import { busyMarkup, markupOf } from "~/src/lib/testing/lib/skeleton"
import { createTestRouter, renderWithRouter } from "~/src/lib/testing/render/render"

import { AcceptInvitationPending } from "~/src/presentation/components/custom/auth/accept-invitation-pending"
import { AuthPending } from "~/src/presentation/components/custom/auth/auth-pending"
import { ForgotPasswordPending } from "~/src/presentation/components/custom/auth/forgot-password-pending"
import { ResetPasswordPending } from "~/src/presentation/components/custom/auth/reset-password-pending"
import { SignInPending } from "~/src/presentation/components/custom/auth/sign-in-pending"
import { SignUpOrderSummaryPending } from "~/src/presentation/components/custom/auth/sign-up-order-summary-pending"
import { SignUpPending } from "~/src/presentation/components/custom/auth/sign-up-pending"
import { TwoFactorPending } from "~/src/presentation/components/custom/auth/two-factor-pending"
import { TwoFactorSetupPending } from "~/src/presentation/components/custom/auth/two-factor-setup-pending"
import { VerifyEmailPending } from "~/src/presentation/components/custom/auth/verify-email-pending"

import { ROUTES } from "~/src/routes"
import { routeTree } from "~/src/routeTree.gen"

const TIER_RETURN_PATH = `${ROUTES.APP.INDEX}?${new URLSearchParams({ tier: LICENSE.TIER.COMPLETE }).toString()}`
const TIER_SIGN_UP = `${ROUTES.AUTH.SIGN_UP}?${new URLSearchParams({ redirect: TIER_RETURN_PATH }).toString()}`

const renderAuthPending = (path: string) =>
  renderWithRouter({
    router: createTestRouter({ path, routeTree }),
    ui: (
      <IntlProvider
        locale={I18N.SUPPORTED_LOCALE.EN_US}
        messages={getTestMessages(I18N.SUPPORTED_LOCALE.EN_US)}
        timeZone={I18N.DEFAULT_TIMEZONE}
      >
        <AuthPending />
      </IntlProvider>
    ),
  })

const pageMarkupAt = ({ Page, path }: { readonly Page: () => JSX.Element; readonly path: string }): string => {
  const { container, unmount } = renderWithRouter({ router: createTestRouter({ path, routeTree }), ui: <Page /> })
  const markup = container.innerHTML
  unmount()

  return markup
}

describe("path-aware skeletons", () => {
  it("renders only the layout chrome at /auth/callback, which has no page skeleton", () => {
    const { container } = renderAuthPending(ROUTES.AUTH.CALLBACK)

    expect(container.querySelector('[aria-busy="true"]')).toBeNull()
  })

  it.each([
    { Page: SignInPending, path: ROUTES.AUTH.SIGN_IN },
    { Page: SignUpPending, path: "/pl-PL/auth/sign-up" },
    { Page: SignUpPending, path: TIER_SIGN_UP },
    { Page: ForgotPasswordPending, path: ROUTES.AUTH.FORGOT_PASSWORD },
    { Page: ResetPasswordPending, path: ROUTES.AUTH.RESET_PASSWORD },
    { Page: TwoFactorPending, path: ROUTES.AUTH.TWO_FACTOR },
    { Page: TwoFactorSetupPending, path: ROUTES.AUTH.TWO_FACTOR_SETUP },
    { Page: VerifyEmailPending, path: ROUTES.AUTH.VERIFY_EMAIL },
    { Page: AcceptInvitationPending, path: `/pl-PL${ROUTES.AUTH.INVITE}?token=invitation-token` },
  ])("renders the skeleton of the page at $path", ({ Page, path }) => {
    const page = pageMarkupAt({ Page, path })
    const { container } = renderAuthPending(path)

    expect(container.querySelectorAll('[aria-busy="true"]')).toHaveLength(1)
    expect(busyMarkup(container)).toBe(page)
  })
})

describe("sign-up skeleton", () => {
  it("draws the order summary's skeleton in place of the description when the redirect carries a tier", () => {
    const summary = markupOf(<SignUpOrderSummaryPending />)
    const { container } = renderAuthPending(TIER_SIGN_UP)

    expect(busyMarkup(container)).toContain(summary)
  })

  it("draws the description's skeleton without a tier", () => {
    const summary = markupOf(<SignUpOrderSummaryPending />)
    const { container } = renderAuthPending(ROUTES.AUTH.SIGN_UP)

    expect(busyMarkup(container)).not.toContain(summary)
  })
})
