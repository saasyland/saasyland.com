import type { ComponentProps, JSX } from "react"

import { CircleCheck } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

interface GetStartedStepProps extends ComponentProps<"li"> {
  readonly done: boolean
  readonly number: number
  readonly title: string
  readonly total: number
}

export const GetStartedStep = ({ children, className, done, number, title, total, ...props }: GetStartedStepProps): JSX.Element => {
  const t = useTranslations("pages.license.setup")

  return (
    <li className={cn("flex gap-4 py-4 last:pb-0", className)} {...props}>
      <span
        aria-hidden
        className={cn("flex size-6 shrink-0 items-center justify-center rounded-full text-label tabular-nums", {
          "border border-border text-muted-foreground": !done,
          "text-ring": done,
        })}
      >
        {done ? <CircleCheck className="size-6" strokeWidth={1.75} /> : number}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-2.5">
        <p className={cn("text-body-sm font-medium", { "text-foreground": !done, "text-muted-foreground": done })}>
          <span className="sr-only">{t("position", { number, total })} </span>
          {title}
          <span className="sr-only"> {done ? t("done") : t("todo")}</span>
        </p>
        {children}
      </div>
    </li>
  )
}
