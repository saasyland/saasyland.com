import { ADMIN_NAVIGATION } from "../../../src/modules/_core/constants/admin-navigation"

const BAR_HEIGHT = 56
const LIST_TOP = 12
const GROUP_LABEL = 28
const GROUP_GAP = 12
const ITEM = 32
const ITEM_GAP = 2

const GENERATED_ITEMS = new Set([
  "navigation.auth.admin.dashboard",
  "navigation.products.admin.products",
  "navigation.payments.admin.orders",
  "navigation.auth.admin.userManagement",
  "navigation.auth.admin.settings",
])

export const SIDEBAR_NAVIGATION = ADMIN_NAVIGATION.GROUPS.map((group) => ({
  ...group,
  items: group.items.filter((item) => GENERATED_ITEMS.has(item.label)),
})).filter(({ items }) => items.length > 0)

export const SIDEBAR_PAGES = SIDEBAR_NAVIGATION.flatMap(({ items, key }) => items.map((item) => ({ ...item, group: key })))

const ROW_CENTERS = new Map(
  SIDEBAR_NAVIGATION.flatMap((group, groupIndex) => {
    const top = SIDEBAR_NAVIGATION.slice(0, groupIndex).reduce(
      (height, { items }) => height + GROUP_LABEL + items.length * (ITEM + ITEM_GAP) - ITEM_GAP + GROUP_GAP,
      BAR_HEIGHT + LIST_TOP,
    )

    return group.items.map((item, index) => [item.label, top + GROUP_LABEL + index * (ITEM + ITEM_GAP) + ITEM / 2] as const)
  }),
)

export const sidebarRowCenter = (label: string): number => ROW_CENTERS.get(label) ?? 0
