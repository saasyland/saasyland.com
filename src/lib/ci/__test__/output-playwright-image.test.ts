import { describe, expect, it, vi } from "vite-plus/test"

import { PLAYWRIGHT_DISTRIBUTION, PLAYWRIGHT_IMAGE, PLAYWRIGHT_IMAGE_OUTPUT } from "~/src/lib/dependencies/playwright-image"
import { captureProgramOutput } from "~/src/lib/testing/lib/program-output"

import manifest from "~/package.json" with { type: "json" }

describe("output-playwright-image", () => {
  it("writes the e2e image of the declared Playwright release as a step output", async () => {
    const output = captureProgramOutput()

    vi.resetModules()
    await import("~/src/lib/ci/output-playwright-image")

    expect(output.stdout()).toBe(
      `${PLAYWRIGHT_IMAGE_OUTPUT}=${PLAYWRIGHT_IMAGE.REGISTRY}:v${manifest.devDependencies["@playwright/test"]}-${PLAYWRIGHT_DISTRIBUTION.E2E}\n`,
    )
  })
})
