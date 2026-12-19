import { IMMUTABLE_FILE_PATH_PREFIXES } from "~/src/platform/static-files"

import { CACHE_CONTROL, CACHE_CONTROL_HEADER, HTTP_STATUS } from "~/src/modules/_core/constants/api"

export const isImmutableFile = (pathname: string): boolean => IMMUTABLE_FILE_PATH_PREFIXES.some((prefix) => pathname.startsWith(prefix))

export const serveImmutableFile = async ({
  env,
  request,
}: {
  readonly env: Cloudflare.Env
  readonly request: Request
}): Promise<Response> => {
  const file = await env.ASSETS.fetch(request)
  if (file.status !== HTTP_STATUS.NOT_FOUND) {
    return file
  }

  return new Response("", { headers: { [CACHE_CONTROL_HEADER]: CACHE_CONTROL.NO_STORE }, status: HTTP_STATUS.NOT_FOUND })
}
