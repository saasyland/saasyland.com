import { BASE_ERROR_CODES, defineErrorCodes } from "better-auth"
import { ADMIN_ERROR_CODES, TWO_FACTOR_ERROR_CODES } from "better-auth/client/plugins"

export const ERROR_CODES = {
  ...BASE_ERROR_CODES,
  ...ADMIN_ERROR_CODES,
  ...TWO_FACTOR_ERROR_CODES,
  ...defineErrorCodes({
    ACCOUNT_LICENSED: "This account already holds an active licence",
    CONFLICT: "This already exists",
    CUSTOMER_LINKED: "The customer of this order is linked to another account",
    FORBIDDEN: "You are not allowed to do this",
    INTERNAL_ERROR: "Something went wrong",
    LICENSE_ACTIVE: "You already have an active licence",
    NOT_FOUND: "Not found",
    PASSWORD_COMPROMISED: "The password you entered has been compromised. Please choose a different password.",
    TOO_MANY_REQUESTS: "Too many requests",
    UNAUTHORIZED: "You are not signed in",
    YOU_CANNOT_CHANGE_YOUR_OWN_ROLE: "You cannot change your own role",
  }),
}
