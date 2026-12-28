import { createElement } from "react"

import { createEvent, fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { DRAG_AND_DROP } from "~/src/modules/_core/constants/drag-and-drop"

import { acceptMove } from "~/src/lib/browser/drag-and-drop"

describe(acceptMove, () => {
  it("accepts a drop over the element it handles and shows the drag as a move", () => {
    render(createElement("ul", { onDragOver: acceptMove }))
    const dataTransfer: Pick<DataTransfer, "dropEffect"> = { dropEffect: DRAG_AND_DROP.EFFECT.NONE }
    const event = createEvent.dragOver(screen.getByRole("list"), { dataTransfer })

    fireEvent(screen.getByRole("list"), event)

    expect(event.defaultPrevented).toBe(true)
    expect(dataTransfer.dropEffect).toBe(DRAG_AND_DROP.EFFECT.MOVE)
  })
})
