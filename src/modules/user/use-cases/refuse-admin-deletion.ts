import "@tanstack/react-start/server-only"

import { APIError } from "better-auth/api"
import type { UserWithRole } from "better-auth/plugins/admin"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { HTTP } from "~/src/modules/_core/constants/http"

export const refuseAdminDeletion = ({ role }: Pick<UserWithRole, "id" | "role">): Promise<void> => {
  if (role === AUTH.ROLE.ADMIN) {
    throw APIError.from(HTTP.STATUS.BAD_REQUEST, ERROR_CODES.YOU_CANNOT_REMOVE_YOURSELF)
  }

  return Promise.resolve()
}
