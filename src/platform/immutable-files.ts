import { IMMUTABLE_FILE_PATH_PREFIXES, MISSING_FILE_CACHE_CONTROL } from "~/src/platform/static-files"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"

export const isImmutableFile = (pathname: string): boolean => IMMUTABLE_FILE_PATH_PREFIXES.some((prefix) => pathname.startsWith(prefix))

export const serveImmutableFile = async (request: Request, env: Cloudflare.Env): Promise<Response> => {
  const file = await env.ASSETS.fetch(request)
  if (file.status !== HTTP_STATUS.NOT_FOUND) {
    return file
  }

  return new Response("", { headers: { "Cache-Control": MISSING_FILE_CACHE_CONTROL }, status: HTTP_STATUS.NOT_FOUND })
}
