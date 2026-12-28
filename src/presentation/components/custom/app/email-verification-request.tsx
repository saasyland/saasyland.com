import { type JSX, useId } from "react"

import { MailWarning } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import type { User } from "~/src/modules/user/user.types"

import { EmailVerificationActions } from "~/src/presentation/components/custom/app/email-verification-actions"
import { ADDRESS_TAGS } from "~/src/presentation/components/custom/auth/address-tags"

export const EmailVerificationRequest = ({ email }: { readonly email: User["select"]["email"] }): JSX.Element => {
  const t = useTranslations("components.custom.email-verification-banner")
  const headingId = useId()

  return (
    <section
      aria-labelledby={headingId}
      className="mb-6 flex flex-col gap-4 rounded-lg border border-ring/40 bg-ring/5 p-5 md:mb-8 md:flex-row md:p-6"
    >
      <span
        aria-hidden
        className="flex size-10 shrink-0 items-center justify-center rounded-full border border-ring/40 bg-ring/10 text-ring"
      >
        <MailWarning className="size-4" strokeWidth={2} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <h2 className="text-title text-balance text-foreground" id={headingId}>
            {t("title")}
          </h2>
          <p className="max-w-[68ch] text-body-sm text-pretty text-muted-foreground">
            {t.rich("body", { ...ADDRESS_TAGS, email, hours: AUTH.EMAIL_LINK_LIFETIME_HOURS })}
          </p>
        </div>
        <EmailVerificationActions email={email} />
      </div>
    </section>
  )
}
