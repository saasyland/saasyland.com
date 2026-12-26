import { type ComponentProps, type JSX, type ReactNode, useId } from "react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

interface CheckoutActivationPanelProps extends ComponentProps<"section"> {
  readonly body: ReactNode
  readonly icon: ReactNode
  readonly title: string
}

export const CheckoutActivationPanel = ({
  body,
  children,
  className,
  icon,
  title,
  ...props
}: CheckoutActivationPanelProps): JSX.Element => {
  const headingId = useId()

  return (
    <section
      aria-labelledby={headingId}
      className={cn("flex items-start gap-5 rounded-lg border border-border bg-card p-6 md:p-8", className)}
      {...props}
    >
      <span
        aria-hidden
        className="flex size-11 shrink-0 items-center justify-center rounded-full border border-ring/40 bg-ring/10 text-ring"
      >
        {icon}
      </span>
      <div className="flex min-w-0 flex-col items-start gap-2">
        <h2 className="text-title text-balance text-foreground" id={headingId}>
          {title}
        </h2>
        <output className="block max-w-[60ch] text-body-sm text-pretty text-muted-foreground">{body}</output>
        {children}
      </div>
    </section>
  )
}
