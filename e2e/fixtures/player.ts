import type { Page } from "@playwright/test"

export const mediaTime = (page: Page): Promise<number> => page.locator("video").evaluate((video: HTMLVideoElement) => video.currentTime)

export const pauseOncePlaying = async (page: Page): Promise<() => Promise<void>> => {
  const playback = await page.locator("video").evaluateHandle((video: HTMLVideoElement) => {
    const { promise: paused, resolve } = Promise.withResolvers<void>()
    video.addEventListener(
      "playing",
      () => {
        video.pause()
        resolve()
      },
      { once: true },
    )

    return { paused }
  })

  return () => playback.evaluate(({ paused }) => paused)
}
