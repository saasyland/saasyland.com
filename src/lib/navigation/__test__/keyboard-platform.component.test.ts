import { readFileSync } from "node:fs"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { APPLE_PLATFORM_PATTERN, KEYBOARD_PLATFORM, KEYBOARD_PLATFORM_ATTRIBUTE } from "~/src/modules/_core/constants/keyboard-platform"

import { keyboardPlatformScript, markKeyboardPlatform } from "~/src/lib/navigation/keyboard-platform"

const OPTIONS = { applePattern: APPLE_PLATFORM_PATTERN, attribute: KEYBOARD_PLATFORM_ATTRIBUTE, platforms: KEYBOARD_PLATFORM }

const USER_AGENTS = {
  ANDROID: "Mozilla/5.0 (Linux; Android 15; Pixel 9)",
  IPAD: "Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X)",
  IPHONE: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)",
  MAC: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)",
  WINDOWS: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
} as const

const root = document.documentElement

const markFor = ({
  userAgent,
  userAgentData,
}: {
  readonly userAgent: string
  readonly userAgentData?: { readonly platform: string }
}): string | null => {
  vi.spyOn(navigator, "userAgent", "get").mockReturnValue(userAgent)
  if (userAgentData) {
    Object.defineProperty(navigator, "userAgentData", { configurable: true, value: userAgentData })
  }

  markKeyboardPlatform(OPTIONS)

  return root.getAttribute(KEYBOARD_PLATFORM_ATTRIBUTE)
}

describe("the platform marked before the first paint", () => {
  afterEach(() => {
    Reflect.deleteProperty(navigator, "userAgentData")
    root.removeAttribute(KEYBOARD_PLATFORM_ATTRIBUTE)
    vi.restoreAllMocks()
  })

  it.each([
    { expected: KEYBOARD_PLATFORM.APPLE, platform: "macOS" },
    { expected: KEYBOARD_PLATFORM.OTHER, platform: "Windows" },
    { expected: KEYBOARD_PLATFORM.OTHER, platform: "Android" },
  ])("reads $platform from the client hints first: $expected", ({ expected, platform }) => {
    expect(markFor({ userAgent: USER_AGENTS.MAC, userAgentData: { platform } })).toBe(expected)
  })

  it.each([
    { expected: KEYBOARD_PLATFORM.APPLE, userAgent: USER_AGENTS.MAC },
    { expected: KEYBOARD_PLATFORM.APPLE, userAgent: USER_AGENTS.IPHONE },
    { expected: KEYBOARD_PLATFORM.APPLE, userAgent: USER_AGENTS.IPAD },
    { expected: KEYBOARD_PLATFORM.OTHER, userAgent: USER_AGENTS.WINDOWS },
    { expected: KEYBOARD_PLATFORM.OTHER, userAgent: USER_AGENTS.ANDROID },
  ])("falls back to the user agent in a browser without client hints: $userAgent is $expected", ({ expected, userAgent }) => {
    expect(markFor({ userAgent })).toBe(expected)
  })

  it("shows the Apple glyph only on a page marked as Apple's, through the stylesheet's variant", () => {
    const css = readFileSync("src/presentation/styles/globals.css", "utf8")

    expect(css).toContain(`@custom-variant apple (&:where([${KEYBOARD_PLATFORM_ATTRIBUTE}=${KEYBOARD_PLATFORM.APPLE}] *));`)
  })

  it("inlines the same function into the document head, with nothing that ends the script", () => {
    const script = keyboardPlatformScript()

    expect(script).toBe(`(${markKeyboardPlatform.toString()})(${JSON.stringify(OPTIONS)})`)
    expect(script).not.toMatch(/<\/script|__vite|import\(/u)
  })
})
