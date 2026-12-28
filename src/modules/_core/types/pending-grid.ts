import type { ReactNode } from "react"

export interface PendingGrid {
  column: {
    readonly cell: ReactNode
    readonly id: string
    readonly width: number
  }
}
