export const KITS_CHECKED_ON = new Date("2026-12-07T00:00:00Z")

export const KITS_CHECKED_DATE_FORMAT = { dateStyle: "long", timeZone: "UTC" } as const

export const KIT = {
  MAKERKIT: "makerkit",
  SAASYLAND: "saasyland",
  SUPASTARTER: "supastarter",
  TANSTARTER: "tanstarter",
} as const

export const KIT_LIST_PRICES = {
  [KIT.MAKERKIT]: { pro: 349, teams: 649 },
  [KIT.SUPASTARTER]: { agency: 1499, solo: 349, startup: 799 },
  [KIT.TANSTARTER]: { lifetime: 199 },
} as const

export const COMPARED_KITS = [
  { id: KIT.SUPASTARTER, name: "supastarter", url: "https://supastarter.dev/tanstack-start-saas-boilerplate" },
  { id: KIT.MAKERKIT, name: "MakerKit", url: "https://makerkit.dev/tanstack-start" },
  { id: KIT.TANSTARTER, name: "TanStarter", url: "https://tanstarter.dev" },
] as const
