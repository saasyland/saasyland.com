import "@tanstack/react-start/server-only"

import { createElement } from "react"

import { getRequest } from "@tanstack/react-start/server"

import { sendEmail } from "~/src/integrations/resend/resend.utils"
import { loadTranslator } from "~/src/integrations/use-intl/i18n.messages"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"
import { localeOfCallbackURL, localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { withinRecipientRateLimit } from "~/src/modules/rate-limit/rate-limit.server"
import { USER } from "~/src/modules/user/user.constants"
import type { User } from "~/src/modules/user/user.types"

import { DeleteAccountEmail } from "~/src/presentation/emails/delete-account-email"
import { ROUTES } from "~/src/routes"

export const sendDeleteAccountEmail = async ({
  token,
  url,
  user,
}: {
  readonly token: string
  readonly url: string
  readonly user: Pick<User["select"], "email" | "name">
}): Promise<void> => {
  if (await withinRecipientRateLimit({ kind: USER.EMAIL_PURPOSE.DELETE_ACCOUNT, recipient: user.email })) {
    const locale = localeOfCallbackURL(url)
    const confirmUrl = new URL(localizePathname({ locale, pathname: ROUTES.APP.SETTINGS.DELETE_ACCOUNT }), getRequest().url)
    confirmUrl.searchParams.set("token", token)
    const t = await loadTranslator({ locale, namespace: NAMESPACES.EMAILS.DELETE_ACCOUNT_EMAIL })

    await sendEmail({
      idempotency: { purpose: USER.EMAIL_PURPOSE.DELETE_ACCOUNT, token },
      locale,
      namespace: NAMESPACES.EMAILS.DELETE_ACCOUNT_EMAIL,
      react: createElement(DeleteAccountEmail, { confirmUrl: confirmUrl.toString(), name: user.name }),
      subject: t("subject"),
      to: user.email,
    })
  }
}
