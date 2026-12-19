export const SHADCN_STYLE = "aria-lyra"

interface HandTypedUpstream {
  readonly members: readonly [string, ...string[]]
  readonly name: string
}

export const HAND_TYPED_UPSTREAM: readonly HandTypedUpstream[] = [
  { members: ["children"], name: "accordion" },
  { members: ["children", "className"], name: "alert-dialog" },
  { members: ["separatorClassName"], name: "breadcrumb" },
  { members: ["className"], name: "button" },
  { members: ["children", "className"], name: "dialog" },
  { members: ["className"], name: "popover" },
  { members: ["children", "className"], name: "progress" },
  { members: ["children", "className"], name: "sheet" },
  { members: ["className"], name: "slider" },
  { members: ["children"], name: "toggle-group" },
]
