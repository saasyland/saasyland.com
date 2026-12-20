import { Children, type ReactNode } from "react"

export const isRenderable = (node: ReactNode): boolean => Children.toArray(node).some((child) => child !== "")
