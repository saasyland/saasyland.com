import { Search } from "lucide-react"

import { cn } from "../../lib/cn"

interface SearchFieldProps {
  readonly hasCaret?: boolean
  readonly isFocused?: boolean
  readonly placeholder: string
  readonly value?: string
}

export function SearchField({ hasCaret = false, isFocused = false, placeholder, value = "" }: SearchFieldProps) {
  const isTyped = value.length > 0

  return (
    <div
      className={cn("flex h-8 grow items-center gap-2 rounded-md border border-input bg-foreground/4 px-2.5 text-body-sm", {
        "border-ring ring-3 ring-ring/16": isFocused,
      })}
    >
      <Search className="size-4 text-muted-foreground" />
      <span className={cn("text-muted-foreground", { "text-foreground": isTyped })}>{isTyped ? value : placeholder}</span>
      {hasCaret && <span className="-ml-1.75 h-4 w-px bg-foreground" />}
    </div>
  )
}
