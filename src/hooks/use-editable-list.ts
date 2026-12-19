import { type RefObject, useRef } from "react"
import { flushSync } from "react-dom"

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
      flushSync(remove)
      const rows = [...(listRef.current?.children ?? [])]
      const row = rows.at(Math.min(index, rows.length - 1))
      const control = row?.querySelector<HTMLElement>(FIELD_SELECTOR) ?? addRef.current
      control?.focus()
    },
  }
}
