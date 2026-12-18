import type { JSX } from "react"

import { useLocation } from "@tanstack/react-router"
import { ChevronDown, ExternalLink, TextAlignStart } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { deLocalizePathname } from "~/src/integrations/use-intl/i18n.paths"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { cn } from "~/src/lib/cn"
import { docsMarkdownPath } from "~/src/lib/docs-markdown-path"

import { buttonVariants } from "~/src/presentation/components/shadcn/button"

import { APP_URL } from "~/src/presentation/branding"

export const DOCS_PAGE_ASSISTANTS_ID = "docs-page-assistants"

const ASSISTANTS = [
  { label: "page.openInChatGpt", url: "https://chatgpt.com/" },
  { label: "page.openInClaude", url: "https://claude.ai/new" },
] as const

const OUTBOUND = { rel: "noopener nofollow", target: "_blank" } as const

const ACTION_CLASS = cn(buttonVariants({ size: "sm", variant: "secondary" }), "[&_svg]:text-muted-foreground")

const assistantUrl = ({ prompt, url }: { readonly prompt: string; readonly url: string }): string =>
  `${url}?${new URLSearchParams({ q: prompt }).toString()}`

export const DocsPageActions = (): JSX.Element => {
  const t = useTranslations("fumadocs")
  const pathname = useLocation({ select: (location) => deLocalizePathname(location.pathname) })

  const markdown = docsMarkdownPath({ locale: getCurrentLocale(), pathname })
  const prompt = t("page.prompt", { url: `${APP_URL}${markdown}` })

  return (
    <div className="not-prose flex flex-wrap items-center gap-2 border-b border-border pt-2 pb-6">
      <a className={ACTION_CLASS} href={markdown}>
        <TextAlignStart aria-hidden data-icon="inline-start" />
        {t("page.viewAsMarkdown")}
      </a>
      <button className={cn(ACTION_CLASS, "[anchor-name:--docs-page-assistants]")} popoverTarget={DOCS_PAGE_ASSISTANTS_ID} type="button">
        {t("page.open")}
        <ChevronDown aria-hidden data-icon="inline-end" />
      </button>
      <div
        className="min-w-44 rounded-lg border-0 bg-popover p-1 text-popover-foreground shadow-md ring-1 ring-foreground/10 [position-anchor:--docs-page-assistants] [position-area:bottom_span-right] [position-try-fallbacks:flip-inline,flip-block,flip-block_flip-inline] supports-[position-area:bottom]:inset-auto supports-[position-area:bottom]:m-0 supports-[position-area:bottom]:mt-1"
        id={DOCS_PAGE_ASSISTANTS_ID}
        popover="auto"
      >
        {ASSISTANTS.map(({ label, url }) => (
          <a
            className="flex items-center justify-between gap-4 rounded-sm px-2 py-1.5 text-sm whitespace-nowrap outline-hidden hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent focus-visible:text-accent-foreground [&_svg]:size-3.5 [&_svg]:text-muted-foreground"
            href={assistantUrl({ prompt, url })}
            key={url}
            {...OUTBOUND}
          >
            {t(label)}
            <ExternalLink aria-hidden />
          </a>
        ))}
      </div>
    </div>
  )
}
