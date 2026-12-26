import { appResponse } from "~/src/integrations/cloudflare-workers/workers.app-response"
import { withSecurityHeaders } from "~/src/integrations/cloudflare-workers/workers.response-headers"
import { runScheduledTasks } from "~/src/integrations/cloudflare-workers/workers.scheduled-tasks"

export default {
  async fetch(request: Request): Promise<Response> {
    const response = await appResponse(request)

    return withSecurityHeaders({ request, response })
  },

  scheduled: ({ cron }: ScheduledController): Promise<void> => runScheduledTasks(cron),
} satisfies ExportedHandler<Cloudflare.Env>
