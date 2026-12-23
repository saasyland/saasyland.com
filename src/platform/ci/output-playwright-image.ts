import process from "node:process"

import { PLAYWRIGHT_IMAGE_OUTPUT, declaredPlaywrightImage } from "~/src/platform/toolchain/playwright-image"

export const outputPlaywrightImage = ({ meta }: { readonly meta: Pick<ImportMeta, "main"> }): void => {
  if (meta.main) {
    process.stdout.write(`${PLAYWRIGHT_IMAGE_OUTPUT}=${declaredPlaywrightImage()}\n`)
  }
}

outputPlaywrightImage({ meta: import.meta })
