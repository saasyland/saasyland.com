import { useRef } from "react"

const FIELD_SELECTOR = "input, textarea"

export const useEditableList = () => {
  const addRef = useRef<HTMLButtonElement>(null)
  const listRef = useRef<HTMLOListElement>(null)

  const focusNeighbour = (index: number): void => {
    const row = listRef.current?.children.item(index)
    const neighbour = row?.nextElementSibling ?? row?.previousElementSibling
    const control = neighbour?.querySelector<HTMLElement>(FIELD_SELECTOR) ?? addRef.current
    control?.focus()
  }

  return { addRef, focusNeighbour, listRef }
}
