import type { MouseEvent } from "react"

export const opensElsewhere = ({
  altKey,
  ctrlKey,
  metaKey,
  shiftKey,
}: Pick<MouseEvent, "altKey" | "ctrlKey" | "metaKey" | "shiftKey">): boolean => altKey || ctrlKey || metaKey || shiftKey
