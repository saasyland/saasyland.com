import { createEvent, fireEvent, render, screen } from "@testing-library/react"
import { expect, it } from "vite-plus/test"

import { DROP_EFFECT } from "~/src/modules/_core/constants/drag-and-drop"

import { acceptMove } from "~/src/lib/browser/drag-and-drop"

it("accepts a drop over the element it handles and shows the drag as a move", () => {
  render(<div data-testid="target" onDragOver={acceptMove} />)
  const dataTransfer: Pick<DataTransfer, "dropEffect"> = { dropEffect: DROP_EFFECT.NONE }
  const event = createEvent.dragOver(screen.getByTestId("target"), { dataTransfer })

  fireEvent(screen.getByTestId("target"), event)

  expect(event.defaultPrevented).toBe(true)
  expect(dataTransfer.dropEffect).toBe(DROP_EFFECT.MOVE)
})
