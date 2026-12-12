import type { JSX } from "react"

import { useRouterState } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { deLocalizePathname } from "~/src/integrations/use-intl/i18n.paths"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { docsMarkdownPath } from "~/src/lib/docs-markdown-path"

import { APP_URL } from "~/src/presentation/branding"

const ASSISTANTS = [
  { label: "page.openInChatGpt", url: "https://chatgpt.com/" },
  { label: "page.openInClaude", url: "https://claude.ai/new" },
] as const

const OUTBOUND = { rel: "noopener nofollow", target: "_blank" } as const

const assistantUrl = (url: string, prompt: string): string => `${url}?${new URLSearchParams({ q: prompt }).toString()}`

export const DocsPageActions = (): JSX.Element => {
  const t = useTranslations("fumadocs")
  const pathname = useRouterState({ select: (state) => deLocalizePathname(state.location.pathname) })

  const markdown = docsMarkdownPath({ locale: getCurrentLocale(), pathname })
  const prompt = t("page.prompt", { url: `${APP_URL}${markdown}` })

  return (
    <p className="not-prose flex flex-wrap gap-x-4 gap-y-1 text-sm text-fd-muted-foreground [&_a]:underline [&_a]:decoration-fd-muted-foreground/40 [&_a]:underline-offset-4 [&_a]:transition-colors [&_a]:hover:text-fd-foreground [&_a]:hover:decoration-current [&_a]:motion-reduce:transition-none">
      <a href={markdown}>{t("page.viewAsMarkdown")}</a>
      {ASSISTANTS.map(({ label, url }) => (
        <a href={assistantUrl(url, prompt)} key={url} {...OUTBOUND}>
          {t(label)}
        </a>
      ))}
    </p>
  )
}
