import type { ComponentProps, JSX, ReactNode } from "react"

import { cn } from "~/src/lib/cn"

interface LockedLessonPanelProps extends Omit<ComponentProps<"div">, "title"> {
  readonly body: ReactNode
  readonly icon: ReactNode
  readonly title: string
}

export const LockedLessonPanel = ({ body, children, className, icon, title, ...props }: LockedLessonPanelProps): JSX.Element => (
  <div className={cn("flex flex-col items-center px-6 text-center", className)} {...props}>
    <span
      aria-hidden
      className="flex size-11 items-center justify-center rounded-full border border-ring/40 bg-background/70 text-ring backdrop-blur-sm [&_svg]:size-4 [&_svg]:stroke-[2.25]"
    >
      {icon}
    </span>
    <h2 className="mt-5 text-title text-balance text-foreground">{title}</h2>
    <p className="mt-2 max-w-[46ch] text-body-sm text-pretty text-muted-foreground">{body}</p>
    {children}
  </div>
)
