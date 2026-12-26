import type { ComponentProps, JSX } from "react"

import { CopyCheck, Link } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { useTransientFlag } from "~/src/hooks/use-transient-flag"

import { attemptAsync } from "~/src/lib/errors/result"

const CONFIRMATION_MS = 1500

export const MdxHeadingLink = ({ href, ...props }: Omit<ComponentProps<"a">, "children" | "onClick">): JSX.Element => {
  const t = useTranslations("fumadocs")
  const [hasCopied, showCopied] = useTransientFlag(CONFIRMATION_MS)

  const copyAddress = async (address: string): Promise<void> => {
    const written = await attemptAsync(() => navigator.clipboard.writeText(address))

    if (written.ok) {
      showCopied()
    }
  }

  return (
    <a
      {...props}
      aria-label={hasCopied ? t("copy.linkCopied") : t("copy.link")}
      data-heading-link=""
      href={href}
      onClick={(event) => {
        void copyAddress(event.currentTarget.href)
      }}
    >
      {hasCopied ? <CopyCheck aria-hidden /> : <Link aria-hidden />}
    </a>
  )
}
