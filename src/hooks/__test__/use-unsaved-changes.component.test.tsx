import { renderHook } from "@testing-library/react"
import { expect, it } from "vite-plus/test"

import { useUnsavedChanges } from "~/src/hooks/use-unsaved-changes"

const SAVED = { tags: ["launch"], title: "Draft" }
const EDITED = { tags: ["launch"], title: "Edited draft" }

const formWith = (values: typeof SAVED, isTouched = true) => ({ state: { isTouched, values } })

it("finds nothing unsaved in a form the visitor has not changed, even when its default values have moved on", () => {
  const { result } = renderHook(() => useUnsavedChanges(SAVED))

  expect(result.current.isUnsaved(formWith(EDITED, false))).toBe(false)
})

it("finds unsaved changes once a changed form differs from its default values, and none when it matches them again", () => {
  const { result } = renderHook(() => useUnsavedChanges(SAVED))

  expect(result.current.isUnsaved(formWith(EDITED))).toBe(true)
  expect(result.current.isUnsaved(formWith({ tags: [...SAVED.tags], title: SAVED.title }))).toBe(false)
})

it("compares the form with the values it last saved, not with its default values", () => {
  const { result, rerender } = renderHook(() => useUnsavedChanges(SAVED))

  result.current.markSaved(EDITED)
  rerender()

  expect(result.current.isUnsaved(formWith(EDITED))).toBe(false)
  expect(result.current.isUnsaved(formWith(SAVED))).toBe(true)
})
