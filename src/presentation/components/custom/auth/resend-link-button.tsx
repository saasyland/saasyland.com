import type { ComponentProps, JSX, PropsWithChildren } from "react"

import { Loader2 } from "lucide-react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { MILLISECONDS_PER_SECOND } from "~/src/modules/_core/constants/time"

import { formatClock } from "~/src/lib/time/duration"

import { Button } from "~/src/presentation/components/shadcn/button"

interface ResendLinkButtonProps extends PropsWithChildren<Omit<ComponentProps<typeof Button>, "children" | "isDisabled" | "isPending">> {
  readonly cooldownSeconds: number
  readonly isPending: boolean
}

export const ResendLinkButton = ({
  children,
  className,
  cooldownSeconds,
  isPending,
  ...props
}: Readonly<ResendLinkButtonProps>): JSX.Element => (
  <Button
    className={cn("h-11 gap-2 px-5 text-body-sm font-semibold transition-[background-color,color,translate]", className)}
    data-testid="email-link-resend-button"
    isDisabled={cooldownSeconds > 0}
    isPending={isPending}
    {...props}
  >
    {isPending && <Loader2 aria-hidden className="size-4 animate-spin" strokeWidth={1.5} />}
    {children}
    {cooldownSeconds > 0 && (
      <span aria-hidden className="text-spec tabular-nums opacity-80">
        {formatClock(cooldownSeconds * MILLISECONDS_PER_SECOND)}
      </span>
    )}
  </Button>
)
