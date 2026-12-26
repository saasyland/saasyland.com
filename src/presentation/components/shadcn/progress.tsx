import { type ComponentProps, type PropsWithChildren, type ReactNode, createContext, use } from "react"

import {
  Label as LabelPrimitive,
  type LabelProps,
  type ProgressBarProps,
  type ProgressBarRenderProps,
  ProgressBar as ProgressPrimitive,
} from "react-aria-components"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

const PROGRESS_FULL_PERCENT = 100

const ProgressContext = createContext<ProgressBarRenderProps | undefined>(undefined)

const useProgress = (): ProgressBarRenderProps => {
  const context = use(ProgressContext)

  if (context) {
    return context
  }

  throw new Error("useProgress must be used within a Progress.")
}

const Progress = ({
  children,
  className,
  ...props
}: PropsWithChildren<Omit<ProgressBarProps, "children" | "className"> & Pick<ComponentProps<"div">, "className">>) => (
  <ProgressPrimitive className={cn("flex flex-wrap gap-3", className)} data-slot="progress" {...props}>
    {(progress) => (
      <ProgressContext value={progress}>
        {children}
        <ProgressTrack>
          <ProgressIndicator />
        </ProgressTrack>
      </ProgressContext>
    )}
  </ProgressPrimitive>
)

const ProgressTrack = ({ className, ...props }: ComponentProps<"span">) => (
  <span
    className={cn("relative flex h-1 w-full items-center overflow-x-hidden rounded-full bg-muted", className)}
    data-slot="progress-track"
    {...props}
  />
)

const ProgressIndicator = ({ className, ...props }: Omit<ComponentProps<"span">, "style">) => {
  const { percentage = PROGRESS_FULL_PERCENT } = useProgress()
  const style = { width: `${String(percentage)}%` }

  return <span className={cn("h-full bg-primary transition-[width]", className)} data-slot="progress-indicator" style={style} {...props} />
}

const ProgressLabel = ({ className, ...props }: Readonly<LabelProps>) => (
  <LabelPrimitive className={cn("text-sm font-medium", className)} data-slot="progress-label" {...props} />
)

const ProgressValue = ({
  children,
  className,
  ...props
}: Omit<ComponentProps<"span">, "children"> & {
  children?: (value: string) => ReactNode
}) => {
  const { valueText = "" } = useProgress()

  return (
    <span className={cn("ml-auto text-sm text-muted-foreground tabular-nums", className)} data-slot="progress-value" {...props}>
      {children && valueText.length > 0 ? children(valueText) : valueText}
    </span>
  )
}

export { Progress, ProgressIndicator, ProgressLabel, ProgressTrack, ProgressValue }
