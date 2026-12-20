import type { PropsWithChildren } from "react"

interface PageTitleProps {
  readonly description?: string
  readonly title: string
}

export function PageTitle({ children, description = "", title }: PropsWithChildren<PageTitleProps>) {
  return (
    <div className="flex items-end justify-between border-b pb-6">
      <div className="flex flex-col gap-1">
        <div className="text-statement text-foreground">{title}</div>
        {description.length > 0 && <div className="max-w-2xl text-body-sm text-muted-foreground">{description}</div>}
      </div>
      {children}
    </div>
  )
}
