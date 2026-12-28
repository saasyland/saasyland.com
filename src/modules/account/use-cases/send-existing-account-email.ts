import "@tanstack/react-start/server-only"

import { createElement } from "react"

import { asc, eq } from "drizzle-orm"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { sendEmail } from "~/src/integrations/resend/resend.utils"
import { loadTranslator } from "~/src/integrations/use-intl/i18n.messages"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { ACCOUNT } from "~/src/modules/account/account.constants"
import { account } from "~/src/modules/account/account.schema"
import { accountEmailLinks } from "~/src/modules/account/account.server"
import { withinRecipientRateLimit } from "~/src/modules/rate-limit/rate-limit.server"
import type { User } from "~/src/modules/user/user.types"

import { APP_NAME } from "~/src/presentation/branding"
import { ExistingAccountEmail } from "~/src/presentation/emails/existing-account-email"

export const sendExistingAccountEmail = async ({
  callbackURL,
  user,
}: {
  readonly callbackURL: string
  readonly user: Pick<User["select"], "email" | "id" | "name">
}): Promise<void> => {
  if (await withinRecipientRateLimit({ kind: ACCOUNT.EMAIL_PURPOSE.EXISTING_ACCOUNT, recipient: user.email })) {
    const { locale, resetPasswordUrl, signInUrl } = accountEmailLinks(callbackURL)
    const t = await loadTranslator({ locale, namespace: NAMESPACES.EMAILS.EXISTING_ACCOUNT_EMAIL })
    const linked = await db
      .select({ providerId: account.providerId })
      .from(account)
      .where(eq(account.userId, user.id))
      .orderBy(asc(account.providerId))

    await sendEmail({
      idempotency: { purpose: ACCOUNT.EMAIL_PURPOSE.EXISTING_ACCOUNT, token: crypto.randomUUID() },
      locale,
      namespace: NAMESPACES.EMAILS.EXISTING_ACCOUNT_EMAIL,
      react: createElement(ExistingAccountEmail, {
        name: user.name,
        providers: linked.map(({ providerId }) => providerId),
        resetPasswordUrl,
        signInUrl,
      }),
      subject: t("subject", { appName: APP_NAME }),
      to: user.email,
    })
  }
}
