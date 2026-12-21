import type { Page } from "@playwright/test"

export const paintFrames = async ({ count, page }: { readonly count: number; readonly page: Page }): Promise<void> => {
  await page.evaluate(async (frames) => {
    for (let painted = 0; painted < frames; painted += 1) {
      const frame = Promise.withResolvers<void>()
      requestAnimationFrame(() => {
        frame.resolve()
      })
      await frame.promise
    }
  }, count)
}
