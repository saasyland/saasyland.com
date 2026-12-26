import { APPLE_PLATFORM_PATTERN, KEYBOARD_PLATFORM, KEYBOARD_PLATFORM_ATTRIBUTE } from "~/src/modules/_core/constants/keyboard-platform"

import { toScriptJson } from "~/src/lib/encoding/script-json"

export interface KeyboardPlatformMarkOptions {
  readonly applePattern: string
  readonly attribute: string
  readonly platforms: typeof KEYBOARD_PLATFORM
}

const KEYBOARD_PLATFORM_MARK: KeyboardPlatformMarkOptions = {
  applePattern: APPLE_PLATFORM_PATTERN,
  attribute: KEYBOARD_PLATFORM_ATTRIBUTE,
  platforms: KEYBOARD_PLATFORM,
}

export const markKeyboardPlatform = ({ applePattern, attribute, platforms }: KeyboardPlatformMarkOptions): void => {
  const platform = navigator.userAgentData?.platform ?? navigator.userAgent

  document.documentElement.setAttribute(attribute, new RegExp(applePattern, "u").test(platform) ? platforms.APPLE : platforms.OTHER)
}

export const keyboardPlatformScript = (): string => `(${markKeyboardPlatform.toString()})(${toScriptJson(KEYBOARD_PLATFORM_MARK)})`
