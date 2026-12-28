import { USER } from "~/src/modules/user/user.constants"
import type { User } from "~/src/modules/user/user.types"

export const getUserStatus = (row: Pick<User["select"], "banned" | "emailVerified">): User["status"] => {
  if (row.banned) {
    return USER.STATUS.BANNED
  }

  if (row.emailVerified) {
    return USER.STATUS.ACTIVE
  }

  return USER.STATUS.PENDING
}

export const getUserInitials = (name: string): string => {
  const [first = "?", second] = name.trim().split(/\s+/u).filter(Boolean)

  const initials = second ? `${first.charAt(0)}${second.charAt(0)}` : first.slice(0, USER.INITIALS_LENGTH)

  return initials.toUpperCase()
}
