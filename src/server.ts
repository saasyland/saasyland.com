import { appResponse } from "~/src/platform/app-response"
import { isImmutableFile, serveImmutableFile } from "~/src/platform/immutable-files"
import { REQUEST_HANDLERS } from "~/src/platform/worker/request-handlers"
import { SCHEDULED_TASKS } from "~/src/platform/worker/scheduled-tasks"

import { BASE_CONTENT_SECURITY_POLICY, HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { ERROR_CODES } from "~/src/modules/_core/constants/errors"

import { isSelfFramed, withSecurityHeaders, withSelfFraming } from "~/src/lib/response-headers"

const FAILURE_EVENT = {
  FETCH: "worker.fetch.failed",
  SCHEDULED_TASK: "worker.scheduled-task.failed",
} as const

const respond = async ({ env, request }: { readonly env: Cloudflare.Env; readonly request: Request }): Promise<Response> => {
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
}

export default {
  async fetch(request: Request, env: Cloudflare.Env): Promise<Response> {
    try {
      return await respond({ env, request })
    } catch (error) {
      const { pathname, protocol } = new URL(request.url)
      console.error({ event: FAILURE_EVENT.FETCH, method: request.method, path: pathname }, error)

      return withSecurityHeaders({
        response: Response.json({ error: ERROR_CODES.INTERNAL_ERROR }, { status: HTTP_STATUS.INTERNAL_SERVER_ERROR }),
        securityContext: { policy: BASE_CONTENT_SECURITY_POLICY, protocol },
      })
    }
  },

  async scheduled(controller: ScheduledController): Promise<void> {
    const tasks = SCHEDULED_TASKS.filter(({ schedule }) => schedule === controller.cron)
    const outcomes = await Promise.allSettled(tasks.map(({ run }) => run()))

    for (const outcome of outcomes) {
      if (outcome.status === "rejected") {
        console.error({ cron: controller.cron, event: FAILURE_EVENT.SCHEDULED_TASK }, outcome.reason)
      }
    }
  },
} satisfies ExportedHandler<Cloudflare.Env>
