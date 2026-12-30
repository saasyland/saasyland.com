import type { ReactNode } from "react"

export const textValueOf = (children: ReactNode | ((values: never) => ReactNode)): string =>
  typeof children === "string" || typeof children === "number" ? String(children) : ""
