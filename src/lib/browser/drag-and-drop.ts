import type { DragEvent } from "react"

import { DROP_EFFECT } from "~/src/modules/_core/constants/drag-and-drop"

export const acceptMove = (event: DragEvent<HTMLElement>): void => {
  event.preventDefault()
  event.dataTransfer.dropEffect = DROP_EFFECT.MOVE
}
