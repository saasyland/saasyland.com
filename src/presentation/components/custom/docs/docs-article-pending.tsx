import type { JSX } from "react"

import { useLocation } from "@tanstack/react-router"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"
import { deLocalizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { ROUTES } from "~/src/routes"

const LIST_WIDTHS = ["w-full", "w-11/12", "w-4/5", "w-5/6"]

export const DocsArticlePending = (): JSX.Element => {
  const isIndex = useLocation({ select: (location) => deLocalizePathname(location.pathname) === ROUTES.DOCS.INDEX })

  return (
    <div className="mx-auto flex w-full max-w-225 flex-col px-4 pt-6 md:px-6 md:pt-8 xl:px-8 xl:pt-14">
      {!isIndex && <Skeleton className="mb-4 h-lh w-16 scale-y-70 text-sm" />}
      <Skeleton className="h-10.5 w-2/5 scale-y-70" />
      <div className="mt-4 flex flex-col text-lg">
        <Skeleton className="h-lh w-full scale-y-70" />
        <Skeleton className="h-lh w-1/2 scale-y-70" />
      </div>
      <Skeleton className="mt-12 h-11.5 w-full rounded-lg border border-border bg-transparent xl:hidden" />
      <div className="mt-4 flex flex-col text-base/7 xl:mt-12">
        <Skeleton className="h-lh w-full scale-y-70" />
        <Skeleton className="h-lh w-3/4 scale-y-70" />
      </div>
      <div className="mt-5 flex flex-col gap-2 pl-5 text-base/7">
        {LIST_WIDTHS.map((width) => (
          <Skeleton className={cn("h-lh scale-y-70", width)} key={width} />
        ))}
      </div>
      <Skeleton className="mt-5 h-72 w-full rounded-lg border border-border bg-transparent" />
      <Skeleton className="mt-12 h-lh w-1/3 scale-y-70 text-2xl" />
      <div className="mt-6 flex flex-col text-base/7">
        <Skeleton className="h-lh w-full scale-y-70" />
        <Skeleton className="h-lh w-full scale-y-70" />
        <Skeleton className="h-lh w-2/5 scale-y-70" />
      </div>
    </div>
  )
}
