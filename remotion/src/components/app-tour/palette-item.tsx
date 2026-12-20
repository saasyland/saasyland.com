import { CornerDownLeft, type LucideIcon } from "lucide-react"

import { cn } from "../../lib/cn"

interface PaletteItemProps {
  readonly detail?: string
  readonly icon: LucideIcon
  readonly isSelected?: boolean
  readonly title: string
}

export function PaletteItem({ detail = "", icon: Icon, isSelected = false, title }: PaletteItemProps) {
  return (
    <div className={cn("flex items-center gap-3 rounded-md px-2 py-1.5", { "bg-muted": isSelected })}>
      <span
        className={cn("flex size-8 shrink-0 items-center justify-center rounded-sm border bg-background text-muted-foreground", {
          "border-foreground/15 text-foreground": isSelected,
        })}
      >
        <Icon className="size-4" />
      </span>
      <span className="flex grow flex-col">
        <span className="text-body-sm leading-[1.4] font-medium">{title}</span>
        {detail.length > 0 && <span className="text-spec leading-[1.4] text-muted-foreground">{detail}</span>}
      </span>
      {isSelected && <CornerDownLeft className="size-3.5 text-muted-foreground" />}
    </div>
  )
}
