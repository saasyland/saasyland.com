import { INITIALS_LENGTH, USER_STATUS, type USER_STATUSES } from "~/src/modules/user/user.constants"
import type { User } from "~/src/modules/user/user.types"

export type UserStatus = (typeof USER_STATUSES)[number]

export const getUserStatus = (row: Pick<User["select"], "banned" | "emailVerified">): UserStatus => {
  if (row.banned) {
    return USER_STATUS.BANNED
  }

  if (row.emailVerified) {
    return USER_STATUS.ACTIVE
  }

  return USER_STATUS.PENDING
}

export const getUserInitials = (name: string): string => {
  const [first = "?", second = ""] = name
    .trim()
    .split(/\s+/u)
    .filter((part) => part !== "")

  const initials = second === "" ? first.slice(0, INITIALS_LENGTH) : `${first.charAt(0)}${second.charAt(0)}`

  return initials.toUpperCase()
}
