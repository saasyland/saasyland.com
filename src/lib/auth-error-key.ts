import { AUTH_ERRORS, type AuthErrorMessageKey } from "~/src/integrations/better-auth/auth.errors"

export const isAuthErrorKey = (key?: string): key is AuthErrorMessageKey => Object.values<string | undefined>(AUTH_ERRORS).includes(key)
