import type { JSX, ReactNode } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { getRouteApi, useLocation } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { isRole } from "~/src/integrations/better-auth/auth.access"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { INVITATION } from "~/src/modules/invitation/invitation.constants"
import { invitationQuery } from "~/src/modules/invitation/use-cases/get-invitation"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { AcceptInvitationClaim } from "~/src/presentation/components/custom/auth/accept-invitation-claim"
import { AcceptInvitationForm } from "~/src/presentation/components/custom/auth/accept-invitation-form"
import { AcceptInvitationHeading } from "~/src/presentation/components/custom/auth/accept-invitation-heading"
import { AcceptInvitationSignInLink } from "~/src/presentation/components/custom/auth/accept-invitation-sign-in-link"
import { AcceptInvitationSignOut } from "~/src/presentation/components/custom/auth/accept-invitation-sign-out"
import { AcceptInvitationUnavailable } from "~/src/presentation/components/custom/auth/accept-invitation-unavailable"
import { OAuthButtons } from "~/src/presentation/components/custom/auth/oauth-buttons"
import { OAuthDivider } from "~/src/presentation/components/custom/auth/oauth-divider"

import { APP_NAME } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const route = getRouteApi(ROUTES.AUTH.INVITE)

const SIGN_IN_TAGS = {
  link: (chunks: ReactNode) => <AcceptInvitationSignInLink>{chunks}</AcceptInvitationSignInLink>,
}

export const AcceptInvitation = (): JSX.Element => {
  const t = useTranslations("pages.auth.invite")

  const { token = "" } = route.useSearch()
  const invitePage = useLocation({ select: (location) => location.publicHref })
  const { invitation } = useSuspenseQuery(invitationQuery({ token })).data
  const session = useSuspenseQuery(getCurrentSessionQuery).data

  if (!invitation) {
    return <AcceptInvitationUnavailable />
  }

  if (invitation.status !== INVITATION.STATUS.PENDING) {
    return <AcceptInvitationUnavailable status={invitation.status} />
  }

  if (session?.user.email.toLowerCase() === invitation.email) {
    const currentRole = session.user.role
    const keepsRole = isRole(currentRole) && currentRole !== AUTH.DEFAULT_ROLE
    const role = keepsRole ? currentRole : invitation.role

    return (
      <>
        <AcceptInvitationHeading description={t("claim.description", { email: invitation.email, role: t(`roles.${role}`) })}>
          {t("claim.title")}
        </AcceptInvitationHeading>
        <AcceptInvitationClaim />
      </>
    )
  }

  if (session) {
    return (
      <>
        <AcceptInvitationHeading description={t("mismatch.description", { current: session.user.email, invited: invitation.email })}>
          {t("mismatch.title")}
        </AcceptInvitationHeading>
        <AcceptInvitationSignOut />
      </>
    )
  }

  return (
    <>
      <AcceptInvitationHeading description={t("form.description", { email: invitation.email, role: t(`roles.${invitation.role}`) })}>
        {t("form.title", { appName: APP_NAME })}
      </AcceptInvitationHeading>
      <div className="mt-10 flex flex-col gap-6">
        <OAuthButtons search={{ redirect: invitePage }} />
        <OAuthDivider />
        <AcceptInvitationForm email={invitation.email} />
      </div>
      <p className="mt-10 text-body-sm text-muted-foreground">{t.rich("form.hasAccount", SIGN_IN_TAGS)}</p>
    </>
  )
}
