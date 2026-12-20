import { cn } from "../../lib/cn"

interface TwoLinesProps {
  readonly isMono?: boolean
  readonly primary: string
  readonly secondary: string
}

export function TwoLines({ isMono = false, primary, secondary }: TwoLinesProps) {
  return (
    <span className="flex min-w-0 flex-col">
      <span className="text-body-sm leading-[1.35] font-medium whitespace-nowrap text-foreground">{primary}</span>
      <span className={cn("text-spec leading-[1.35] text-muted-foreground", { "font-mono": isMono })}>{secondary}</span>
    </span>
  )
}
