import "@tanstack/react-start/server-only"

import { createElement } from "react"

import { getRequest } from "@tanstack/react-start/server"

import type { Auth } from "~/src/integrations/better-auth/auth.types"
import { sendEmail } from "~/src/integrations/resend/resend.utils"
import { loadTranslator } from "~/src/integrations/use-intl/i18n.messages"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { AppError } from "~/src/modules/_core/utils/errors"
import { INVITATION } from "~/src/modules/invitation/invitation.constants"
import { withinRecipientRateLimit } from "~/src/modules/rate-limit/rate-limit.server"
import type { User } from "~/src/modules/user/user.types"

import { APP_NAME } from "~/src/presentation/branding"
import { InvitationEmail } from "~/src/presentation/emails/invitation-email"
import { ROUTES } from "~/src/routes"

export const sendInvitationEmail = async ({
  email,
  inviter,
  locale,
  role,
  token,
}: {
  readonly email: User["select"]["email"]
  readonly inviter: string
  readonly locale: I18n["locale"]
  readonly role: Auth["role"]
  readonly token: string
}): Promise<void> => {
  if (await withinRecipientRateLimit({ kind: INVITATION.EMAIL_PURPOSE.INVITATION, recipient: email })) {
    const acceptUrl = new URL(localizePathname({ locale, pathname: ROUTES.AUTH.INVITE }), getRequest().url)
    acceptUrl.searchParams.set("token", token)
    const t = await loadTranslator({ locale, namespace: NAMESPACES.EMAILS.INVITATION_EMAIL })

    await sendEmail({
      idempotency: { purpose: INVITATION.EMAIL_PURPOSE.INVITATION, token },
      locale,
      namespace: NAMESPACES.EMAILS.INVITATION_EMAIL,
      react: createElement(InvitationEmail, { acceptUrl: acceptUrl.toString(), inviter, role }),
      subject: t("subject", { appName: APP_NAME }),
      to: email,
    })

    return
  }

  throw new AppError(ERROR_CODES.TOO_MANY_REQUESTS)
}
