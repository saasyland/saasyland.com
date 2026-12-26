import { TIMEZONES } from "~/src/modules/_core/constants/timezone"

import { APP_SLUG } from "~/src/presentation/branding"

export const ADMIN_USER_DETAILS = ["role", "status", "emailVerified", "twoFactorEnabled", "timezone", "createdAt", "updatedAt"] as const
export const BAN_REASON_MAX_LENGTH = 255
export const INITIALS_LENGTH = 2

export const LOCAL_ADMIN = {
  DEFAULT_PASSWORD: "LocalAdmin123!",
  EMAIL: `admin@${APP_SLUG}.test`,
  PASSWORD_VARIABLE: "LOCAL_ADMIN_PASSWORD",
} as const

const [firstTimezone, ...otherTimezones] = TIMEZONES

export const TIMEZONE_CODES = [firstTimezone.iana, ...otherTimezones.map(({ iana }) => iana)] as const

export const USER_EMAIL_PURPOSE = {
  DELETE_ACCOUNT: "delete-account",
} as const

export const USER_MUTATION_KEYS = {
  BAN: ["user", "banUser"],
  CONFIRM_ACCOUNT_DELETION: ["user", "confirmAccountDeletion"],
  CREATE: ["user", "createUser"],
  DELETE: ["user", "deleteUser"],
  IMPERSONATE: ["user", "impersonateUser"],
  RENAME: ["user", "renameUser"],
  REQUEST_ACCOUNT_DELETION: ["user", "requestAccountDeletion"],
  SET_PASSWORD: ["user", "setUserPassword"],
  SET_ROLE: ["user", "setUserRole"],
  STOP_IMPERSONATING: ["user", "stopImpersonatingUser"],
  UNBAN: ["user", "unbanUser"],
  UPDATE_PREFERENCES: ["user", "updatePreferences"],
} as const

export const USER_QUERY_KEYS = {
  ALL: ["user"],
  DETAIL: ["user", "getUser"],
  LIST: ["user", "getUsers"],
  SEARCH: ["user", "searchUsers"],
  SIGNUPS: ["user", "getUserSignups"],
} as const

export const USER_SORT_COLUMNS = [
  "user",
  "role",
  "status",
  "emailVerified",
  "twoFactorEnabled",
  "timezone",
  "createdAt",
  "updatedAt",
] as const

export const USER_STATUS = {
  ACTIVE: "active",
  BANNED: "banned",
  PENDING: "pending",
} as const

export const USER_STATUSES = [USER_STATUS.ACTIVE, USER_STATUS.PENDING, USER_STATUS.BANNED] as const
