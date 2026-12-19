import { type CSSProperties, type ComponentProps, type ReactNode, createContext, use } from "react"

import {
  Label as LabelPrimitive,
  type LabelProps,
  type ProgressBarProps,
  type ProgressBarRenderProps,
  ProgressBar as ProgressPrimitive,
} from "react-aria-components"

import { cn } from "~/src/lib/cn"

const PROGRESS_FULL_PERCENT = 100
const PROGRESS_WIDTH_STEPS = 101

const PROGRESS_WIDTH_STYLES: Record<number, CSSProperties> = Object.fromEntries(
  Array.from({ length: PROGRESS_WIDTH_STEPS }, (_, percentage) => [percentage, { width: `${String(percentage)}%` }]),
)

const ProgressContext = createContext<ProgressBarRenderProps | undefined>(undefined)

const useProgress = (): ProgressBarRenderProps => {
  const context = use(ProgressContext)

  if (!context) {
    throw new Error("useProgress must be used within a Progress.")
  }

  return context
}

const Progress = ({
  children,
  className,
  ...props
}: Omit<ProgressBarProps, "children" | "className"> & {
  children?: ReactNode
  className?: string
}) => (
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
  const { isIndeterminate, percentage = 0 } = useProgress()
  const widthPercent = isIndeterminate ? PROGRESS_FULL_PERCENT : Math.min(PROGRESS_FULL_PERCENT, Math.max(0, Math.round(percentage)))

  return (
    <span
      className={cn("h-full bg-primary transition-all", className)}
      data-slot="progress-indicator"
      style={PROGRESS_WIDTH_STYLES[widthPercent] ?? PROGRESS_WIDTH_STYLES[0]}
      {...props}
    />
  )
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
      {children ? children(valueText) : valueText}
    </span>
  )
}

export { Progress, ProgressIndicator, ProgressLabel, ProgressTrack, ProgressValue }
