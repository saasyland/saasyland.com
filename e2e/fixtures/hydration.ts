import { type Locator, expect } from "@playwright/test"

const REACT_KEY_PREFIX = { FIBER: "__reactFiber$", PROPS: "__reactProps$" } as const

const HYDRATION_TIMEOUT_MS = 30_000

export const waitForHydration = async (element: Locator): Promise<void> => {
  await expect
    .poll(
      () =>
        element.evaluate((root, prefix) => {
          const reactValue = ({ key, node }: { readonly key: string; readonly node: Element }): unknown =>
            Reflect.get(node, Object.keys(node).find((name) => name.startsWith(key)) ?? "")
          const nodes = [root, ...root.querySelectorAll("*")]
          const rawHtmlOwners = nodes.filter((node) => {
            const props = reactValue({ key: prefix.PROPS, node })

            return typeof props === "object" && props !== null && "dangerouslySetInnerHTML" in props
          })

          return nodes.every(
            (node) => Boolean(reactValue({ key: prefix.FIBER, node })) || rawHtmlOwners.some((owner) => owner.contains(node)),
          )
        }, REACT_KEY_PREFIX),
      { timeout: HYDRATION_TIMEOUT_MS },
    )
    .toBe(true)
}
