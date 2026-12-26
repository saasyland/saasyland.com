import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { INVITATION_STATUS, InvitationStatus } from "~/src/modules/invitation/invitation.constants"

import { LinkButton } from "~/src/presentation/components/shadcn/button/link-button"

import { AcceptInvitationHeading } from "~/src/presentation/components/custom/auth/accept-invitation-heading"

import { ROUTES } from "~/src/routes"

const UNKNOWN_LINK = "invalid"

interface AcceptInvitationUnavailableProps {
  readonly status?: Exclude<InvitationStatus, typeof INVITATION_STATUS.PENDING>
}

export const AcceptInvitationUnavailable = ({ status }: AcceptInvitationUnavailableProps): JSX.Element => {
  const t = useTranslations("pages.auth.invite")

  const kind = status ?? UNKNOWN_LINK

  return (
    <>
      <AcceptInvitationHeading description={t(`${kind}.description`)}>{t(`${kind}.title`)}</AcceptInvitationHeading>
      <LinkButton className="mt-10 h-11 w-full text-body-sm font-semibold" to={ROUTES.AUTH.SIGN_IN}>
        {t("signIn")}
      </LinkButton>
    </>
  )
}
