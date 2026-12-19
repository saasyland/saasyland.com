import type { ComponentProps, JSX } from "react"

import { CopyCheck, Link } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { useTransientFlag } from "~/src/hooks/use-transient-flag"

const CONFIRMATION_MS = 1500

export const MdxHeadingLink = ({ href, ...props }: Omit<ComponentProps<"a">, "children" | "onClick">): JSX.Element => {
  const t = useTranslations("fumadocs")
  const [hasCopied, showCopied] = useTransientFlag(CONFIRMATION_MS)

  const copyAddress = async (address: string): Promise<void> => {
    await navigator.clipboard.writeText(address)
    showCopied()
  }

  return (
    <a
      {...props}
      aria-label={t(hasCopied ? "copy.linkCopied" : "copy.link")}
      data-heading-link=""
      href={href}
      onClick={(event) => {
        event.preventDefault()
        void copyAddress(event.currentTarget.href)
      }}
    >
      {hasCopied && <CopyCheck aria-hidden />}
      {!hasCopied && <Link aria-hidden />}
    </a>
  )
}
