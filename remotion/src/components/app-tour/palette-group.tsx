import type { PropsWithChildren } from "react"

interface PaletteGroupProps {
  readonly heading: string
}

export function PaletteGroup({ children, heading }: PropsWithChildren<PaletteGroupProps>) {
  return (
    <div>
      <div className="px-2 py-1.5 text-label text-muted-foreground">{heading}</div>
      {children}
    </div>
  )
}
