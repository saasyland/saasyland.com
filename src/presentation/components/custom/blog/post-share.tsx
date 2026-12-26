import { type JSX, useId } from "react"

import { getRouteApi, useHydrated } from "@tanstack/react-router"
import { Check, Link2, Mail, Share } from "lucide-react"
import { Button } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { useTransientFlag } from "~/src/hooks/use-transient-flag"

import { isShareCancelled, postShareLinks } from "~/src/lib/blog/post-share"
import { copyText } from "~/src/lib/browser/copy-text"
import { attemptAsync } from "~/src/lib/errors/result"

import { Bluesky } from "~/src/presentation/components/custom/icons/bluesky"
import { HackerNews } from "~/src/presentation/components/custom/icons/hacker-news"
import { LinkedIn } from "~/src/presentation/components/custom/icons/linked-in"
import { Reddit } from "~/src/presentation/components/custom/icons/reddit"
import { XLogo } from "~/src/presentation/components/custom/icons/x-logo"

import { APP_URL } from "~/src/presentation/branding"

const route = getRouteApi("/_site/_marketing/blog/$")

const CONFIRMATION_MS = 2000

const ICON_STROKE = 1.75

const CONTROL_CLASSNAME =
  "inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors duration-200 ease-exp hover:bg-muted hover:text-foreground"

const LINK_CLASSNAME = cn(CONTROL_CLASSNAME, "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring")

const BUTTON_CLASSNAME = cn(
  CONTROL_CLASSNAME,
  "data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-ring",
)

const SHARE_TARGETS = [
  { icon: XLogo, key: "x" },
  { icon: LinkedIn, key: "linkedin" },
  { icon: Bluesky, key: "bluesky" },
  { icon: HackerNews, key: "hackerNews" },
  { icon: Reddit, key: "reddit" },
] as const

export const PostShare = (): JSX.Element => {
  const t = useTranslations("pages.blog.post.share")
  const labelId = useId()
  const hydrated = useHydrated()

  const { post } = route.useLoaderData()
  const [hasCopied, showCopied] = useTransientFlag(CONFIRMATION_MS)

  const CopyIcon = hasCopied ? Check : Link2
  const canShare = hydrated && "share" in navigator
  const url = new URL(post.url, APP_URL).toString()
  const shared = { title: post.title, url }
  const links = postShareLinks(shared)

  const copyLink = async (): Promise<void> => {
    const hasWritten = await copyText({ copied: t("copied"), failed: t("copyFailed"), text: url })

    if (hasWritten) {
      showCopied()
    }
  }

  const shareNatively = async (): Promise<void> => {
    const result = await attemptAsync(() => navigator.share(shared))

    if (result.ok || isShareCancelled(result.error)) {
      return
    }

    await copyLink()
  }

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <span className="text-label text-muted-foreground uppercase" id={labelId}>
        {t("label")}
      </span>
      <ul aria-labelledby={labelId} className="flex flex-wrap items-center gap-1">
        <li>
          <Button
            aria-label={t("copy")}
            className={cn(BUTTON_CLASSNAME, { "text-ring": hasCopied })}
            onPress={() => {
              void copyLink()
            }}
          >
            <CopyIcon aria-hidden className="size-4" strokeWidth={ICON_STROKE} />
          </Button>
        </li>
        {SHARE_TARGETS.map((target) => (
          <li key={target.key}>
            <a
              aria-label={t(`targets.${target.key}`)}
              className={LINK_CLASSNAME}
              href={links[target.key]}
              rel="noopener noreferrer"
              target="_blank"
            >
              <target.icon className="size-3.5" />
            </a>
          </li>
        ))}
        <li>
          <a aria-label={t("targets.email")} className={LINK_CLASSNAME} href={links.email}>
            <Mail aria-hidden className="size-4" strokeWidth={ICON_STROKE} />
          </a>
        </li>
        <li className={cn({ invisible: !canShare })}>
          <Button
            aria-label={t("native")}
            className={BUTTON_CLASSNAME}
            onPress={() => {
              void shareNatively()
            }}
          >
            <Share aria-hidden className="size-4" strokeWidth={ICON_STROKE} />
          </Button>
        </li>
      </ul>
    </div>
  )
}
