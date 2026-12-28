import { APP_SLUG } from "~/src/presentation/branding"

const STATUS = {
  ACTIVE: "active",
  BANNED: "banned",
  PENDING: "pending",
} as const

export const USER = {
  ACCOUNT_DELETION_NOTICE: {
    LICENSE: "license",
    RECORDS: "records",
  },
  ADMIN_USER_DETAILS: ["role", "status", "emailVerified", "twoFactorEnabled", "timezone", "createdAt", "updatedAt"],
  BAN_REASON_MAX_LENGTH: 255,
  EMAIL_PURPOSE: {
    DELETE_ACCOUNT: "delete-account",
  },
  INITIALS_LENGTH: 2,
  LOCAL_ADMIN: {
    DEFAULT_PASSWORD: "LocalAdmin123!",
    EMAIL: `admin@${APP_SLUG}.test`,
    PASSWORD_VARIABLE: "LOCAL_ADMIN_PASSWORD",
  },
  MUTATION_KEYS: {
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
  },
  QUERY_KEYS: {
    ALL: ["user"],
    DETAIL: ["user", "getUser"],
    LIST: ["user", "getUsers"],
    SEARCH: ["user", "searchUsers"],
    SIGNUPS: ["user", "getUserSignups"],
  },
  SORT_COLUMNS: ["user", "role", "status", "emailVerified", "twoFactorEnabled", "timezone", "createdAt", "updatedAt"],
  STATUS,
  STATUSES: [STATUS.ACTIVE, STATUS.PENDING, STATUS.BANNED],
} as const
