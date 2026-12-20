import { type RefObject, useRef } from "react"

const FIELD_SELECTOR = "input, textarea"

export interface EditableList {
  readonly addRef: RefObject<HTMLButtonElement | null>
  readonly listRef: RefObject<HTMLOListElement | null>
  readonly removeItem: (removal: { readonly index: number; readonly remove: () => void }) => void
}

export const useEditableList = (): EditableList => {
  const addRef = useRef<HTMLButtonElement>(null)
  const listRef = useRef<HTMLOListElement>(null)

  return {
    addRef,
    listRef,

    removeItem: ({ index, remove }) => {
      const row = listRef.current?.children.item(index)
      const neighbour = row?.nextElementSibling ?? row?.previousElementSibling
      const control = neighbour?.querySelector<HTMLElement>(FIELD_SELECTOR) ?? addRef.current
      control?.focus()
      remove()
    },
  }
}
