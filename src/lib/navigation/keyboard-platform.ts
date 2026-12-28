import { KEYBOARD_PLATFORM } from "~/src/modules/_core/constants/keyboard-platform"

import { toScriptJson } from "~/src/lib/encoding/script-json"

interface KeyboardPlatformMarkOptions {
  readonly applePattern: string
  readonly attribute: string
  readonly platforms: typeof KEYBOARD_PLATFORM.NAME
}

const KEYBOARD_PLATFORM_MARK: KeyboardPlatformMarkOptions = {
  applePattern: KEYBOARD_PLATFORM.APPLE_PATTERN,
  attribute: KEYBOARD_PLATFORM.ATTRIBUTE,
  platforms: KEYBOARD_PLATFORM.NAME,
}

export const markKeyboardPlatform = ({ applePattern, attribute, platforms }: KeyboardPlatformMarkOptions): void => {
  const platform = navigator.userAgentData?.platform ?? navigator.userAgent

  document.documentElement.setAttribute(attribute, new RegExp(applePattern, "u").test(platform) ? platforms.APPLE : platforms.OTHER)
}

export const keyboardPlatformScript = (): string => `(${markKeyboardPlatform.toString()})(${toScriptJson(KEYBOARD_PLATFORM_MARK)})`
