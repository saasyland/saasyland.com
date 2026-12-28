const KEY = {
  HELP: "?",
  MODIFIER: "mod",
  PALETTE: "K",
} as const

const SCOPE = {
  PALETTE: "palette",
  WORKSPACE: "workspace",
} as const

export const KEYBOARD_SHORTCUTS = {
  KEY,
  LIST: [
    { keys: [KEY.MODIFIER, KEY.PALETTE], label: "navigation.auth.shortcuts.palette", scope: SCOPE.WORKSPACE },
    { keys: [KEY.MODIFIER, "B"], label: "navigation.auth.shortcuts.sidebar", scope: SCOPE.WORKSPACE },
    { keys: [KEY.HELP], label: "navigation.auth.shortcuts.help", scope: SCOPE.WORKSPACE },
    { keys: ["Esc"], label: "navigation.auth.shortcuts.dismiss", scope: SCOPE.WORKSPACE },
    { keys: ["↑", "↓"], label: "navigation.auth.shortcuts.move", scope: SCOPE.PALETTE },
    { keys: ["↵"], label: "navigation.auth.shortcuts.open", scope: SCOPE.PALETTE },
    { keys: ["Esc"], label: "navigation.auth.shortcuts.close", scope: SCOPE.PALETTE },
  ],
  SCOPE,
  SCOPES: [SCOPE.WORKSPACE, SCOPE.PALETTE],
} as const
