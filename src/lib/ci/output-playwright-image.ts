import process from "node:process"

import { PLAYWRIGHT_IMAGE_OUTPUT, declaredPlaywrightImage } from "~/src/lib/dependencies/playwright-image"

process.stdout.write(`${PLAYWRIGHT_IMAGE_OUTPUT}=${declaredPlaywrightImage()}\n`)
