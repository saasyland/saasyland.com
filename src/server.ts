import { appResponse } from "~/src/platform/app-response"
import { isImmutableFile, serveImmutableFile } from "~/src/platform/immutable-files"
import { REQUEST_HANDLERS } from "~/src/platform/worker/request-handlers"
import { SCHEDULED_TASKS } from "~/src/platform/worker/scheduled-tasks"

import { BASE_CONTENT_SECURITY_POLICY } from "~/src/modules/_core/constants/api"

import { isSelfFramed, withSecurityHeaders, withSelfFraming } from "~/src/lib/response-headers"

export default {
  async fetch(request: Request, env: Cloudflare.Env): Promise<Response> {
    const url = new URL(request.url)
    const { pathname, protocol } = url

    const handler = REQUEST_HANDLERS.find(({ pathPrefix }) => pathname.startsWith(pathPrefix))
    if (handler) {
      return withSecurityHeaders({
        response: await handler.fetch(request),
        securityContext: { policy: BASE_CONTENT_SECURITY_POLICY, protocol },
      })
    }

    if (isImmutableFile(pathname)) {
      return withSecurityHeaders({
        response: await serveImmutableFile({ env, request }),
        securityContext: { policy: BASE_CONTENT_SECURITY_POLICY, protocol },
      })
    }

    const { findMovedPage, redirectToMovedPage } = await import("~/src/lib/moved-pages")

    const moved = findMovedPage(pathname)
    if (moved) {
      return withSecurityHeaders({
        response: redirectToMovedPage({ movedPage: moved, url }),
        securityContext: { policy: BASE_CONTENT_SECURITY_POLICY, protocol },
      })
    }

    const { policy, response } = await appResponse({ env, request })
    if (isSelfFramed(pathname)) {
      return withSelfFraming({ response, securityContext: { policy, protocol } })
    }

    return withSecurityHeaders({ response, securityContext: { policy, protocol } })
  },

  async scheduled(controller: ScheduledController): Promise<void> {
    await Promise.all(SCHEDULED_TASKS.filter(({ schedule }) => schedule === controller.cron).map(({ run }) => run()))
  },
} satisfies ExportedHandler<Cloudflare.Env>
