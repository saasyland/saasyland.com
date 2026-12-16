import process from "node:process"

import { PLAYWRIGHT_IMAGE_OUTPUT, declaredPlaywrightImage } from "~/src/platform/toolchain/playwright-image"

process.stdout.write(`${PLAYWRIGHT_IMAGE_OUTPUT}=${declaredPlaywrightImage()}\n`)
