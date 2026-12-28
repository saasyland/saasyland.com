import { type Locator, type Page, expect } from "@playwright/test"

const PAGE_MARKER = "__pageBeforeCheckout"

export const checklist = (page: Page): Locator => page.getByRole("region", { name: "Get started" })

export const licenceTier = ({ name, page }: { readonly name: string; readonly page: Page }): Locator =>
  page.getByRole("definition").filter({ hasText: new RegExp(`^${name}$`, "u") })

export const pendingKey = (page: Page): Locator =>
  page.getByText("Your key is being issued. It appears here by itself in a few seconds.", { exact: true })

export const markPage = async (page: Page): Promise<void> => {
  await page.evaluate((marker) => Reflect.set(globalThis, marker, true), PAGE_MARKER)
}

export const expectSamePage = async (page: Page): Promise<void> => {
  expect(await page.evaluate((marker): unknown => Reflect.get(globalThis, marker), PAGE_MARKER)).toBe(true)
}
