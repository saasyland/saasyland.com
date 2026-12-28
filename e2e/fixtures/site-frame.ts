import type { Page } from "@playwright/test"

import { DESKTOP_VIEWPORT } from "~/e2e/data/viewports"

export const FRAME_VIEWPORTS = [DESKTOP_VIEWPORT, { height: 1080, width: 1920 }, { height: 1440, width: 2560 }]

export const tokenWidth = ({ page, token }: { readonly page: Page; readonly token: string }): Promise<number> =>
  page.evaluate((name) => {
    const probe = document.createElement("div")
    probe.style.width = `var(${name})`
    document.body.append(probe)
    const { width } = probe.getBoundingClientRect()
    probe.remove()

    return width
  }, token)
