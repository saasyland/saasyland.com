import type { JSX, ReactNode } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { useLocation } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { INVITATION_STATUS } from "~/src/modules/invitation/invitation.constants"
import { invitationQuery } from "~/src/modules/invitation/use-cases/get-invitation"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { AcceptInvitationClaim } from "~/src/presentation/components/custom/auth/accept-invitation-claim"
import { AcceptInvitationForm } from "~/src/presentation/components/custom/auth/accept-invitation-form"
import { AcceptInvitationHeading } from "~/src/presentation/components/custom/auth/accept-invitation-heading"
import { AcceptInvitationMismatch } from "~/src/presentation/components/custom/auth/accept-invitation-mismatch"
import { AcceptInvitationSignInLink } from "~/src/presentation/components/custom/auth/accept-invitation-sign-in-link"
import { AcceptInvitationUnavailable } from "~/src/presentation/components/custom/auth/accept-invitation-unavailable"
import { OAuthButtons } from "~/src/presentation/components/custom/auth/oauth-buttons"
import { OAuthDivider } from "~/src/presentation/components/custom/auth/oauth-divider"

import { APP_NAME } from "~/src/presentation/branding"

const SIGN_IN_TAGS = {
  link: (chunks: ReactNode) => <AcceptInvitationSignInLink>{chunks}</AcceptInvitationSignInLink>,
}

export const AcceptInvitation = ({ token }: { readonly token: string }): JSX.Element => {
  const t = useTranslations("pages.auth.invite")
  const invitePage = useLocation({ select: (location) => location.href })

  const { invitation } = useSuspenseQuery(invitationQuery({ token })).data
  const session = useSuspenseQuery(getCurrentSessionQuery).data

  if (invitation === undefined) {
    return <AcceptInvitationUnavailable />
  }

  if (invitation.status !== INVITATION_STATUS.PENDING) {
    return <AcceptInvitationUnavailable status={invitation.status} />
  }

  if (session !== null && session.user.email.toLowerCase() === invitation.email) {
    return <AcceptInvitationClaim invitation={invitation} token={token} />
  }

  if (session !== null) {
    return <AcceptInvitationMismatch current={session.user.email} invited={invitation.email} />
  }

  return (
    <>
      <AcceptInvitationHeading description={t("form.description", { email: invitation.email, role: t(`roles.${invitation.role}`) })}>
        {t("form.title", { appName: APP_NAME })}
      </AcceptInvitationHeading>
      <div className="mt-10 flex flex-col gap-6">
        <OAuthButtons redirect={invitePage} />
        <OAuthDivider />
        <AcceptInvitationForm email={invitation.email} token={token} />
      </div>
      <p className="mt-10 text-body-sm text-muted-foreground">{t.rich("form.hasAccount", SIGN_IN_TAGS)}</p>
    </>
  )
}
