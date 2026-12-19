const CONTROL_EVENT = { INPUT: "input", LEAVE: "focusout" } as const

type TextControl = HTMLInputElement | HTMLTextAreaElement

const attached = new WeakSet<TextControl>()

const prototypeOf = (control: TextControl): TextControl =>
  control instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype

export const holdTypingUntilKept = (control: TextControl | null): void => {
  if (control === null || attached.has(control)) {
    return
  }

  const hold = (event: Event): void => {
    if (attached.has(control)) {
      control.removeEventListener(CONTROL_EVENT.INPUT, hold)

      return
    }

    event.stopPropagation()
  }

  control.addEventListener(CONTROL_EVENT.INPUT, hold)
}

// Until React ships https://github.com/facebook/react/pull/33129
export const keepValueTypedBeforeHydration = (control: TextControl | null): void => {
  if (control === null || attached.has(control)) {
    return
  }

  attached.add(control)
  if (control.value === control.defaultValue) {
    return
  }

  const typed = control.value
  control.value = control.defaultValue
  Reflect.set(prototypeOf(control), "value", typed, control)
  control.dispatchEvent(new Event(CONTROL_EVENT.INPUT, { bubbles: true }))
  if (control !== control.ownerDocument.activeElement) {
    control.dispatchEvent(new FocusEvent(CONTROL_EVENT.LEAVE, { bubbles: true }))
  }
}
