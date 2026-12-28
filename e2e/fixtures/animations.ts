import type { Page } from "@playwright/test"

export const waitForAnimations = (page: Page): Promise<void> =>
  page.evaluate(async () => {
    const timedAnimations = document
      .getAnimations()
      .filter((animation) => animation.timeline === document.timeline && animation.effect?.getComputedTiming().iterations !== Infinity)
    await Promise.allSettled(timedAnimations.map((animation) => animation.finished))
  })
