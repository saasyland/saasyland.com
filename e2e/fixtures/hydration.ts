import { type Locator, expect } from "@playwright/test"

const REACT_KEY_PREFIX = { FIBER: "__reactFiber$", PROPS: "__reactProps$" } as const

const HYDRATION_TIMEOUT_MS = 30_000

export const waitForHydration = async (element: Locator): Promise<void> => {
  await expect
    .poll(
      () =>
        element.evaluate((root, prefix) => {
          const nodes = [root, ...root.querySelectorAll("*")]
          const rawHtmlOwners = nodes.filter((node) =>
            Object.entries(node).some(
              ([key, props]) => key.startsWith(prefix.PROPS) && props instanceof Object && "dangerouslySetInnerHTML" in props,
            ),
          )

          return nodes.every(
            (node) => Object.keys(node).some((key) => key.startsWith(prefix.FIBER)) || rawHtmlOwners.some((owner) => owner.contains(node)),
          )
        }, REACT_KEY_PREFIX),
      { timeout: HYDRATION_TIMEOUT_MS },
    )
    .toBe(true)
}
