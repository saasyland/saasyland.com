import type { DragEvent } from "react"

import { DRAG_AND_DROP } from "~/src/modules/_core/constants/drag-and-drop"

export const acceptMove = (event: DragEvent<HTMLElement>): void => {
  event.preventDefault()
  event.dataTransfer.dropEffect = DRAG_AND_DROP.EFFECT.MOVE
}
