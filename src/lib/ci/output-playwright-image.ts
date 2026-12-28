import process from "node:process"

import { PLAYWRIGHT_IMAGE } from "~/src/modules/_core/constants/playwright-image"

import { declaredPlaywrightImage } from "~/src/lib/dependencies/playwright-image"

process.stdout.write(`${PLAYWRIGHT_IMAGE.OUTPUT}=${declaredPlaywrightImage()}\n`)
