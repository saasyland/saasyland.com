import { afterEach, describe, expect, it } from "vite-plus/test"

import { KEYBOARD_SHORTCUTS } from "~/src/modules/_core/constants/keyboard-shortcuts"

import { isHelpKey, isPaletteKey } from "~/src/lib/navigation/keyboard-shortcuts"
import { present } from "~/src/lib/testing/lib/present"

const OTHER_KEY = "j"

const LOWER_PALETTE_KEY = KEYBOARD_SHORTCUTS.KEY.PALETTE.toLowerCase()

type Modifiers = Pick<KeyboardEventInit, "altKey" | "ctrlKey" | "metaKey">

interface KeyPress {
  readonly key: string
  readonly modifiers?: Modifiers
  readonly target?: Element
}

const keyDown = ({ key, modifiers = {}, target = document.body }: KeyPress): KeyboardEvent => {
  const event = new KeyboardEvent("keydown", { bubbles: true, key, ...modifiers })
  target.dispatchEvent(event)

  return event
}

const opensPalette = (press: KeyPress): boolean => isPaletteKey(keyDown(press))

const opensHelp = (press: KeyPress): boolean => isHelpKey(keyDown(press))

const typingTarget = (markup: string): Element => {
  document.body.innerHTML = markup

  const field = present(document.body.firstElementChild)

  return field.firstElementChild ?? field
}

afterEach(() => {
  document.body.replaceChildren()
})

describe(isPaletteKey, () => {
  it("opens the palette with the palette key and Cmd or Ctrl, in either case", () => {
    expect(opensPalette({ key: LOWER_PALETTE_KEY, modifiers: { metaKey: true } })).toBe(true)
    expect(opensPalette({ key: KEYBOARD_SHORTCUTS.KEY.PALETTE, modifiers: { ctrlKey: true } })).toBe(true)
  })

  it("ignores the palette key alone and other keys with a modifier", () => {
    expect(opensPalette({ key: KEYBOARD_SHORTCUTS.KEY.PALETTE })).toBe(false)
    expect(opensPalette({ key: OTHER_KEY, modifiers: { metaKey: true } })).toBe(false)
  })
})

describe(isHelpKey, () => {
  it("opens the shortcuts with the help key on the page and in an element that is not editable", () => {
    expect(opensHelp({ key: KEYBOARD_SHORTCUTS.KEY.HELP })).toBe(true)
    expect(opensHelp({ key: KEYBOARD_SHORTCUTS.KEY.HELP, target: typingTarget('<div contenteditable="false"></div>') })).toBe(true)
  })

  it.each(["<input>", "<select></select>", "<textarea></textarea>", '<div contenteditable="true"><span></span></div>'])(
    "leaves the help key to %s, where someone is typing",
    (markup) => {
      expect(opensHelp({ key: KEYBOARD_SHORTCUTS.KEY.HELP, target: typingTarget(markup) })).toBe(false)
    },
  )

  it.each<Modifiers>([{ altKey: true }, { ctrlKey: true }, { metaKey: true }])("ignores the help key with %o", (modifiers) => {
    expect(opensHelp({ key: KEYBOARD_SHORTCUTS.KEY.HELP, modifiers })).toBe(false)
  })

  it("ignores other keys", () => {
    expect(opensHelp({ key: OTHER_KEY })).toBe(false)
  })
})
