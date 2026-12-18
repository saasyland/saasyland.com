import "@tanstack/react-start/server-only"

import { isLocalMode, isRequestHost } from "~/src/platform/hosts"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { AppError } from "~/src/modules/_core/utils/errors"

export const trustedRequestOrigin = (request: Request): string => {
  const url = new URL(request.url)
  const mode = import.meta.env.MODE
  const isTrustedProtocol = url.protocol === "https:" || (isLocalMode(mode) && url.protocol === "http:")

  if (!isTrustedProtocol || !isRequestHost({ host: url.host, mode })) {
    throw new AppError(ERROR_CODES.FORBIDDEN)
  }

  return url.origin
}
