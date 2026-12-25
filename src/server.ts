import { type AppResponse, appResponse } from "~/src/platform/app-response"
import { isImmutableFile, serveImmutableFile } from "~/src/platform/immutable-files"
import { REQUEST_HANDLERS } from "~/src/platform/worker/request-handlers"
import { SCHEDULED_TASKS } from "~/src/platform/worker/scheduled-tasks"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-events"

import { isReadRequest, methodNotAllowed } from "~/src/lib/http"
import { logger } from "~/src/lib/logger"
import { isMovedPage, pageOfPath, redirectToSuccessor } from "~/src/lib/moved-pages"
import { withSecurityHeaders } from "~/src/lib/response-headers"
import { attemptAsync } from "~/src/lib/result"

const respond = async (request: Request): Promise<AppResponse> => {
  const url = new URL(request.url)

  const handler = REQUEST_HANDLERS.find(({ pathPrefix }) => url.pathname.startsWith(pathPrefix))
  if (handler) {
    return { response: isReadRequest(request) ? await handler.fetch(request) : methodNotAllowed() }
  }

  if (isImmutableFile(url.pathname)) {
    return { response: await serveImmutableFile(request) }
  }

  const page = pageOfPath(url.pathname)
  if (isMovedPage(page)) {
    return { response: redirectToSuccessor({ page, url }) }
  }

  return appResponse(request)
}

export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url)
    const answered = await attemptAsync(async () => withSecurityHeaders({ ...(await respond(request)), url }))

    if (answered.ok) {
      return answered.value
    }

    logger.error({ details: { method: request.method, path: url.pathname }, error: answered.error, event: LOG_EVENT.WORKER.FETCH })

    return withSecurityHeaders({
      response: Response.json({ error: ERROR_CODES.INTERNAL_ERROR }, { status: HTTP_STATUS.INTERNAL_SERVER_ERROR }),
      url,
    })
  },

  async scheduled(controller: ScheduledController): Promise<void> {
    const tasks = SCHEDULED_TASKS.filter(({ schedule }) => schedule === controller.cron)

    await Promise.all(
      tasks.map(async ({ run }) => {
        const finished = await attemptAsync(run)

        if (finished.ok) {
          return
        }

        logger.error({ details: { cron: controller.cron }, error: finished.error, event: LOG_EVENT.WORKER.SCHEDULED_TASK })
      }),
    )
  },
} satisfies ExportedHandler<Cloudflare.Env>
