import { type Page, expect } from "@playwright/test"

const SHORTCUT_HANDLED_KEY = "__e2eShortcutHandled"

export const pressShortcut = async ({ keys, page }: { readonly keys: string; readonly page: Page }): Promise<void> => {
  await page.evaluate((handled) => {
    globalThis.addEventListener("keydown", (event) => {
      Reflect.set(globalThis, handled, event.defaultPrevented)
    })
  }, SHORTCUT_HANDLED_KEY)

  await expect
    .poll(async () => {
      await page.keyboard.press(keys)

      return page.evaluate((handled): unknown => Reflect.get(globalThis, handled), SHORTCUT_HANDLED_KEY)
    }, `the page answers ${keys}`)
    .toBe(true)
}
