import type { ComponentProps, JSX, ReactNode } from "react"

import type { LucideIcon } from "lucide-react"

import { cn } from "~/src/lib/cn"

interface LockedLessonPanelProps extends Omit<ComponentProps<"div">, "title"> {
  readonly body: ReactNode
  readonly icon: LucideIcon
  readonly title: string
}

export const LockedLessonPanel = ({ body, children, className, icon: Icon, title, ...props }: LockedLessonPanelProps): JSX.Element => (
  <div className={cn("flex flex-col items-center px-6 text-center", className)} {...props}>
    <span
      aria-hidden
      className="flex size-11 items-center justify-center rounded-full border border-ring/40 bg-background/70 backdrop-blur-sm"
    >
      <Icon className="size-4 text-ring" strokeWidth={2.25} />
    </span>
    <h2 className="mt-5 text-title text-balance text-foreground">{title}</h2>
    <p className="mt-2 max-w-[46ch] text-body-sm text-pretty text-muted-foreground">{body}</p>
    {children}
  </div>
)
