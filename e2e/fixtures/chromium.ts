import type { Page } from "@playwright/test"

const CPU_SLOWDOWN = 4

export const CHROMIUM_TAG = "@chromium"

export const slowDownCpu = async (page: Page): Promise<void> => {
  const devtools = await page.context().newCDPSession(page)
  await devtools.send("Emulation.setCPUThrottlingRate", { rate: CPU_SLOWDOWN })
}

export const exposedRoles = async (page: Page): Promise<string[]> => {
  const devtools = await page.context().newCDPSession(page)
  const { nodes } = await devtools.send("Accessibility.getFullAXTree")
  await devtools.detach()

  return nodes.filter(({ ignored }) => !ignored).map(({ role }) => String(role?.value))
}
