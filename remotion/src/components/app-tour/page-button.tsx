import type { LucideIcon } from "lucide-react"

import { cn } from "../../lib/cn"

interface PageButtonProps {
  readonly icon: LucideIcon
  readonly isEnabled?: boolean
}

export function PageButton({ icon: Icon, isEnabled = false }: PageButtonProps) {
  return (
    <span
      className={cn("flex size-7 items-center justify-center rounded-md border text-muted-foreground opacity-50", {
        "text-foreground opacity-100": isEnabled,
      })}
    >
      <Icon className="size-3.5" />
    </span>
  )
}
