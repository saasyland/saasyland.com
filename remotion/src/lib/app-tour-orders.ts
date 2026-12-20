export const ORDER_STATUS = { PAID: "paid", PARTLY: "partially_refunded", REFUNDED: "refunded" } as const

const TIER = { AGENCY: "agency", COMPLETE: "complete", CORE: "core" } as const

export const ORDERS = [
  { amount: 249, days: 0, email: "maya.chen@example.com", id: "a3f1c2d4", name: "Maya Chen", status: ORDER_STATUS.PAID, tier: TIER.CORE },
  {
    amount: 449,
    days: 0,
    email: "lucas.martin@example.com",
    id: "9b72e1f0",
    name: "Lucas Martin",
    status: ORDER_STATUS.PAID,
    tier: TIER.COMPLETE,
  },
  {
    amount: 1499,
    days: 1,
    email: "aisha.okafor@example.com",
    id: "4c8d0a6e",
    name: "Aisha Okafor",
    status: ORDER_STATUS.PAID,
    tier: TIER.AGENCY,
  },
  {
    amount: 249,
    days: 2,
    email: "kenji.sato@example.com",
    id: "e15b7c93",
    name: "Kenji Sato",
    status: ORDER_STATUS.REFUNDED,
    tier: TIER.CORE,
  },
  {
    amount: 449,
    days: 3,
    email: "sofia.rossi@example.com",
    id: "70d2f8a1",
    name: "Sofia Rossi",
    status: ORDER_STATUS.PAID,
    tier: TIER.COMPLETE,
  },
  {
    amount: 449,
    days: 5,
    email: "wei.chen@example.com",
    id: "c6a94e27",
    name: "Wei Chen",
    status: ORDER_STATUS.PARTLY,
    tier: TIER.COMPLETE,
  },
  {
    amount: 249,
    days: 6,
    email: "zofia.nowak@example.com",
    id: "2e5f1b8c",
    name: "Zofia Nowak",
    status: ORDER_STATUS.PAID,
    tier: TIER.CORE,
  },
] as const

export type Order = (typeof ORDERS)[number]

export const ORDERS_TOTAL = 486
