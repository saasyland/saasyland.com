import { type Ref, type RefObject, useEffect, useLayoutEffect } from "react"

import { useObjectRef } from "react-aria"

import { holdTypingUntilKept, keepValueTypedBeforeHydration } from "~/src/lib/typed-before-hydration"

export const useValueTypedBeforeHydration = <Control extends HTMLInputElement | HTMLTextAreaElement>(
  ref: Ref<Control> | undefined,
): RefObject<Control | null> => {
  const control = useObjectRef(ref)

  useLayoutEffect(() => {
    holdTypingUntilKept(control.current)
  }, [control])

  useEffect(() => {
    keepValueTypedBeforeHydration(control.current)
  }, [control])

  return control
}
