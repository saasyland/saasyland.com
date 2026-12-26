import type { ComponentProps, JSX, ReactNode } from "react"

import { Link, type LinkOptions } from "@tanstack/react-router"
import { ArrowLeft } from "lucide-react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

interface PageHeaderProps extends ComponentProps<"header"> {
  readonly actions?: ReactNode
  readonly back?: { readonly label: string; readonly link: LinkOptions }
  readonly description?: string
  readonly tabs?: JSX.Element
  readonly title: string
}

export const PageHeader = ({
  actions,
  back,
  children,
  className,
  description = "",
  tabs,
  title,
  ...props
}: PageHeaderProps): JSX.Element => (
  <header {...props} className={cn("flex shrink-0 flex-col gap-5 border-b border-border", { "pb-6": !tabs }, className)}>
    <div className="flex flex-wrap items-end gap-4">
      <div className="flex min-w-0 grow basis-64 flex-col gap-1">
        {back && (
          <Link
            className="mb-2 flex w-fit items-center gap-1.5 rounded-sm text-body-sm text-muted-foreground transition-colors duration-200 ease-exp hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            {...back.link}
          >
            <ArrowLeft aria-hidden className="size-4" strokeWidth={1.75} />
            <span className="truncate">{back.label}</span>
          </Link>
        )}
        <h1 className="text-statement font-semibold text-balance text-foreground">{title}</h1>
        {description !== "" && <p className="max-w-2xl text-body-sm text-pretty text-muted-foreground">{description}</p>}
        {children}
      </div>
      {Boolean(actions) && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
    {tabs}
  </header>
)
