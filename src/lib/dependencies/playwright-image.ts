import { PLAYWRIGHT_IMAGE } from "~/src/modules/_core/constants/playwright-image"

import manifest from "~/package.json" with { type: "json" }

export const playwrightImage = ({
  distribution,
  version,
}: {
  readonly distribution: (typeof PLAYWRIGHT_IMAGE.DISTRIBUTION)[keyof typeof PLAYWRIGHT_IMAGE.DISTRIBUTION]
  readonly version: string
}): string => `${PLAYWRIGHT_IMAGE.REGISTRY}:v${version}-${distribution}`

export const declaredPlaywrightImage = (): string =>
  playwrightImage({ distribution: PLAYWRIGHT_IMAGE.DISTRIBUTION.E2E, version: manifest.devDependencies["@playwright/test"] })
