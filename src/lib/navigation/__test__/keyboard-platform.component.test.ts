import { readFileSync } from "node:fs"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { KEYBOARD_PLATFORM } from "~/src/modules/_core/constants/keyboard-platform"

import { scriptCall } from "~/src/lib/encoding/script-json"
import { keyboardPlatformScript, markKeyboardPlatform } from "~/src/lib/navigation/keyboard-platform"

const OPTIONS = { applePattern: KEYBOARD_PLATFORM.APPLE_PATTERN, attribute: KEYBOARD_PLATFORM.ATTRIBUTE, platforms: KEYBOARD_PLATFORM.NAME }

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

  return root.getAttribute(KEYBOARD_PLATFORM.ATTRIBUTE)
}

describe("the platform marked before the first paint", () => {
  afterEach(() => {
    Reflect.deleteProperty(navigator, "userAgentData")
    root.removeAttribute(KEYBOARD_PLATFORM.ATTRIBUTE)
  })

  it.each([
    { expected: KEYBOARD_PLATFORM.NAME.APPLE, platform: "macOS" },
    { expected: KEYBOARD_PLATFORM.NAME.OTHER, platform: "Windows" },
    { expected: KEYBOARD_PLATFORM.NAME.OTHER, platform: "Android" },
  ])("reads $platform from the client hints first: $expected", ({ expected, platform }) => {
    expect(markFor({ userAgent: USER_AGENTS.MAC, userAgentData: { platform } })).toBe(expected)
  })

  it.each([
    { expected: KEYBOARD_PLATFORM.NAME.APPLE, userAgent: USER_AGENTS.MAC },
    { expected: KEYBOARD_PLATFORM.NAME.APPLE, userAgent: USER_AGENTS.IPHONE },
    { expected: KEYBOARD_PLATFORM.NAME.APPLE, userAgent: USER_AGENTS.IPAD },
    { expected: KEYBOARD_PLATFORM.NAME.OTHER, userAgent: USER_AGENTS.WINDOWS },
    { expected: KEYBOARD_PLATFORM.NAME.OTHER, userAgent: USER_AGENTS.ANDROID },
  ])("falls back to the user agent in a browser without client hints: $userAgent is $expected", ({ expected, userAgent }) => {
    expect(markFor({ userAgent })).toBe(expected)
  })

  it("shows the Apple glyph only on a page marked as Apple's, through the stylesheet's variant", () => {
    const css = readFileSync("src/presentation/styles/globals.css", "utf8")

    expect(css).toContain(`@custom-variant apple (&:where([${KEYBOARD_PLATFORM.ATTRIBUTE}=${KEYBOARD_PLATFORM.NAME.APPLE}] *));`)
  })

  it("inlines the same function into the document head, with nothing that ends the script", () => {
    const script = keyboardPlatformScript()

    expect(script).toBe(scriptCall({ options: OPTIONS, run: markKeyboardPlatform }))
    expect(script).not.toMatch(/<\/script|__vite|import\(/u)
  })
})
