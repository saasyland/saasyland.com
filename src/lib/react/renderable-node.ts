import type { ReactNode } from "react"

export const isRenderable = (node: ReactNode): boolean => {
  if (Array.isArray(node)) {
    return node.some((child: ReactNode) => isRenderable(child))
  }

  return typeof node === "number" || (node !== true && Boolean(node))
}
