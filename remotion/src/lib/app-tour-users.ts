export const USER_ROLE = { ADMIN: "admin", CUSTOMER: "customer" } as const
export const USER_STATUS = { ACTIVE: "active", PENDING: "pending" } as const

export const USERS = [
  { days: 0, email: "maya.chen@example.com", name: "Maya Chen", role: USER_ROLE.CUSTOMER, status: USER_STATUS.ACTIVE },
  { days: 0, email: "jonas.weber@example.com", name: "Jonas Weber", role: USER_ROLE.CUSTOMER, status: USER_STATUS.PENDING },
  { days: 1, email: "aisha.okafor@example.com", name: "Aisha Okafor", role: USER_ROLE.CUSTOMER, status: USER_STATUS.ACTIVE },
  { days: 2, email: "wei.chen@example.com", name: "Wei Chen", role: USER_ROLE.CUSTOMER, status: USER_STATUS.ACTIVE },
  { days: 3, email: "lucas.martin@example.com", name: "Lucas Martin", role: USER_ROLE.CUSTOMER, status: USER_STATUS.ACTIVE },
  { days: 5, email: "sofia.rossi@example.com", name: "Sofia Rossi", role: USER_ROLE.CUSTOMER, status: USER_STATUS.ACTIVE },
  { days: 8, email: "zofia.nowak@example.com", name: "Zofia Nowak", role: USER_ROLE.ADMIN, status: USER_STATUS.ACTIVE },
  { days: 12, email: "kenji.sato@example.com", name: "Kenji Sato", role: USER_ROLE.CUSTOMER, status: USER_STATUS.ACTIVE },
] as const

export type User = (typeof USERS)[number]

export const USERS_TOTAL = 2841
