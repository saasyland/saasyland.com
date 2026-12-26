import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { CliStack } from "~/src/presentation/components/custom/landing-page/cli-stack"
import { Marquee } from "~/src/presentation/components/custom/landing-page/marquee"

const LINE_STACK = [
  "Bun",
  "TanStack Start",
  "React",
  "TypeScript",
  "Cloudflare",
  "Drizzle",
  "D1",
  "Better Auth",
  "Zod",
  "Polar",
  "Resend",
  "Tailwind CSS",
  "shadcn/ui",
  "Vitest",
  "Playwright",
] as const

const RECESSED_INTERVAL = 3

const RECESSED_POSITION = 2

export const StackSection = (): JSX.Element => {
  const t = useTranslations("pages.landing.stack")

  return (
    <section aria-label={t("title")} className="relative border-t border-border">
      <div className="mx-auto flex w-full max-w-site flex-col overflow-hidden md:flex-row md:items-stretch">
        <p className="px-6 pt-4 text-label text-muted-foreground uppercase md:flex md:w-56 md:shrink-0 md:items-center md:border-r md:border-border md:px-8 md:pt-0">
          {t("title")}
        </p>

        <Marquee>
          {LINE_STACK.map((name, index) => (
            <span
              className={cn("px-5 text-body-sm font-medium whitespace-nowrap md:px-7", {
                "text-muted-foreground": index % RECESSED_INTERVAL !== RECESSED_POSITION,
                "text-muted-foreground/80": index % RECESSED_INTERVAL === RECESSED_POSITION,
              })}
              key={name}
            >
              {name}
            </span>
          ))}
        </Marquee>
      </div>

      <CliStack />
    </section>
  )
}
