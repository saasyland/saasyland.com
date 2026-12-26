import manifest from "~/package.json" with { type: "json" }

export const PLAYWRIGHT_IMAGE = {
  PLATFORM: "linux/amd64",
  REGISTRY: "mcr.microsoft.com/playwright",
} as const

export const PLAYWRIGHT_DISTRIBUTION = {
  E2E: "resolute",
  VISUAL: "noble",
} as const

type PlaywrightDistribution = (typeof PLAYWRIGHT_DISTRIBUTION)[keyof typeof PLAYWRIGHT_DISTRIBUTION]

export const PLAYWRIGHT_IMAGE_OUTPUT = "image"

export const playwrightImage = ({
  distribution,
  version,
}: {
  readonly distribution: PlaywrightDistribution
  readonly version: string
}): string => `${PLAYWRIGHT_IMAGE.REGISTRY}:v${version}-${distribution}`

export const declaredPlaywrightImage = (): string =>
  playwrightImage({ distribution: PLAYWRIGHT_DISTRIBUTION.E2E, version: manifest.devDependencies["@playwright/test"] })
