import { describe, expect, it } from "vite-plus/test"

import { outputPlaywrightImage } from "~/src/platform/ci/output-playwright-image"
import { captureProgramOutput } from "~/src/platform/testing/lib/program-output"
import { PLAYWRIGHT_DISTRIBUTION, PLAYWRIGHT_IMAGE, PLAYWRIGHT_IMAGE_OUTPUT } from "~/src/platform/toolchain/playwright-image"

import manifest from "~/package.json" with { type: "json" }

describe("output-playwright-image", () => {
  it("writes the e2e image of the declared Playwright release as a step output", () => {
    const output = captureProgramOutput()

    outputPlaywrightImage({ meta: { main: true } })

    expect(output.stdout()).toBe(
      `${PLAYWRIGHT_IMAGE_OUTPUT}=${PLAYWRIGHT_IMAGE.REGISTRY}:v${manifest.devDependencies["@playwright/test"]}-${PLAYWRIGHT_DISTRIBUTION.E2E}\n`,
    )
  })

  it("writes nothing when another module imports it", () => {
    const output = captureProgramOutput()

    outputPlaywrightImage({ meta: { main: false } })

    expect(output.stdout()).toBe("")
  })
})
