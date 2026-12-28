import type { JSX, PropsWithChildren } from "react"

import { CircleCheck, CircleDashed, CircleX, LoaderCircle } from "lucide-react"

import { GITHUB } from "~/src/integrations/github/github.constants"
import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

const STEP_ICONS = {
  [GITHUB.POST_PUBLISH_STEP.DONE]: CircleCheck,
  [GITHUB.POST_PUBLISH_STEP.FAILED]: CircleX,
  [GITHUB.POST_PUBLISH_STEP.RUNNING]: LoaderCircle,
  [GITHUB.POST_PUBLISH_STEP.WAITING]: CircleDashed,
} as const

interface PostPublishStepProps extends Readonly<PropsWithChildren> {
  readonly label: string
  readonly state: keyof typeof STEP_ICONS
}

export const PostPublishStep = ({ children, label, state }: PostPublishStepProps): JSX.Element => {
  const Icon = STEP_ICONS[state]

  return (
    <li className="flex gap-3" data-state={state}>
      <Icon
        aria-hidden
        className={cn("mt-0.5 size-4 shrink-0", {
          "animate-spin text-muted-foreground": state === GITHUB.POST_PUBLISH_STEP.RUNNING,
          "text-destructive": state === GITHUB.POST_PUBLISH_STEP.FAILED,
          "text-muted-foreground/70": state === GITHUB.POST_PUBLISH_STEP.WAITING,
          "text-ring": state === GITHUB.POST_PUBLISH_STEP.DONE,
        })}
      />
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-sm font-medium text-foreground">{label}</span>
        <div className="flex flex-col gap-0.5 text-spec text-muted-foreground">{children}</div>
      </div>
    </li>
  )
}
