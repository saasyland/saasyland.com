import "@tanstack/react-start/server-only"

import { getRequest } from "@tanstack/react-start/server"

import { isLocalMode, isRequestHost } from "~/src/integrations/cloudflare-workers/workers.hosts"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { AppError } from "~/src/modules/_core/utils/errors"

export const trustedRequestOrigin = (): string => {
  const url = new URL(getRequest().url)
  const mode = import.meta.env.MODE
  const isTrustedProtocol = url.protocol === "https:" || (isLocalMode(mode) && url.protocol === "http:")

  if (isTrustedProtocol && isRequestHost({ host: url.host, mode })) {
    return url.origin
  }

  throw new AppError(ERROR_CODES.FORBIDDEN)
}
