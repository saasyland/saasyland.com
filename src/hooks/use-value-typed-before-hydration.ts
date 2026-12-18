import { type Ref, type RefObject, useEffect } from "react"

import { useObjectRef } from "react-aria"

import { keepValueTypedBeforeHydration } from "~/src/lib/typed-before-hydration"

export const useValueTypedBeforeHydration = <Control extends HTMLInputElement | HTMLTextAreaElement>(
  ref: Ref<Control> | undefined,
): RefObject<Control | null> => {
  const control = useObjectRef(ref)

  useEffect(() => {
    keepValueTypedBeforeHydration(control.current)
  }, [control])

  return control
}
