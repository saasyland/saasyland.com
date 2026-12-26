import type { JSX } from "react"

import { useLocation } from "@tanstack/react-router"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"
import { deLocalizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { DocsArticlePending } from "~/src/presentation/components/custom/docs/docs-article-pending"
import { DocsTocPending } from "~/src/presentation/components/custom/docs/docs-toc-pending"

import { ROUTES } from "~/src/routes"

const NAV_WIDTHS = ["w-28", "w-16", "w-24", "w-22", "w-18", "w-20", "w-26", "w-19", "w-17", "w-21"]

export const DocsPending = (): JSX.Element => {
  const isIndex = useLocation({ select: (location) => deLocalizePathname(location.pathname) === ROUTES.DOCS.INDEX })

  return (
    <div aria-busy="true" className="mx-auto flex min-h-dvh w-full max-w-site pt-header md:px-10">
      <div className="sticky top-header hidden h-[calc(100dvh-var(--spacing-header))] w-docs-sidebar shrink-0 flex-col border-x border-sidebar-border bg-sidebar md:flex">
        <div className="flex flex-col gap-3 p-4 pb-2">
          <div className="flex h-lh items-center text-body">
            <Skeleton className="h-lh w-20 scale-y-70" />
          </div>
          <div className="flex h-9 items-center gap-2 rounded-md border border-border px-2.5 text-sm">
            <Skeleton className="size-4 rounded-full" />
            <Skeleton className="h-lh w-14 scale-y-70" />
            <Skeleton className="ml-auto h-5 w-10 rounded-sm" />
          </div>
        </div>
        <div className="flex flex-1 flex-col gap-0.5 overflow-hidden px-4 pt-4 text-sm">
          <div className="mb-4.5 flex h-9 items-center gap-2 px-2">
            <Skeleton className="size-4 rounded-full" />
            <Skeleton className="h-lh w-40 scale-y-70" />
          </div>
          {NAV_WIDTHS.map((width) => (
            <div className="flex h-9 shrink-0 items-center gap-2 px-2" key={width}>
              <Skeleton className="size-4" />
              <Skeleton className={cn("h-lh scale-y-70", width)} />
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-2 p-4 pt-2">
          <Skeleton className="h-9 w-full rounded-md border border-border bg-transparent" />
          <Skeleton className="h-9 w-full rounded-md border border-border bg-transparent" />
        </div>
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-12 shrink-0 items-center gap-1 border-b px-1 md:hidden">
          <Skeleton className="m-3.25 size-4.5" />
          <Skeleton className="h-lh w-32 scale-y-70 text-sm" />
          <Skeleton className="m-3.25 ml-auto size-4.5" />
        </div>
        <DocsArticlePending hasBreadcrumb={!isIndex} />
      </div>
      <div className="sticky top-header hidden h-[calc(100dvh-var(--spacing-header))] w-docs-toc shrink-0 flex-col pt-12 pr-4 text-sm xl:flex">
        <DocsTocPending />
      </div>
    </div>
  )
}
