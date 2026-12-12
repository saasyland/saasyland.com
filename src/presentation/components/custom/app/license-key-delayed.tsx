import type { JSX, ReactNode } from "react"

import { useTranslations } from "use-intl/react"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Spinner } from "~/src/presentation/components/shadcn/spinner"

import { CONTACT_EMAIL } from "~/src/presentation/branding"

const EMAIL_TAGS = {
  email: CONTACT_EMAIL,
  mail: (chunks: ReactNode) => (
    <a
      className="font-medium text-foreground underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      href={`mailto:${CONTACT_EMAIL}`}
    >
      {chunks}
    </a>
  ),
}

interface LicenseKeyDelayedProps {
  readonly isRefetching: boolean
  readonly onRetry: () => void
}

export const LicenseKeyDelayed = ({ isRefetching, onRetry }: LicenseKeyDelayedProps): JSX.Element => {
  const t = useTranslations("pages.license.keyDelayed")

  return (
    <div className="flex flex-col items-start gap-3 rounded-lg border border-dashed border-border px-4 py-3" role="status">
      <p className="text-sm text-pretty text-muted-foreground">{t.rich("body", EMAIL_TAGS)}</p>
      <Button isDisabled={isRefetching} onPress={onRetry} size="sm" variant="outline">
        {isRefetching && <Spinner />}
        {t("retry")}
      </Button>
    </div>
  )
}
