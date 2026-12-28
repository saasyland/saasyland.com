import { HTTP } from "~/src/modules/_core/constants/http"

import { TEST_WORKER_KIND } from "~/e2e/data/worker"
import type { E2e } from "~/e2e/e2e.types"

export const NEWSLETTER_TEST_WORKER = [
  {
    kind: TEST_WORKER_KIND.ENDPOINT,
    path: "/__test/newsletter",

    respond: async ({ env, url }) => {
      const email = url.searchParams.get("email") ?? ""
      if (email.endsWith("@example.test")) {
        const subscriber = await env.DB.prepare(
          "SELECT locale, source, status, unsubscribe_token AS unsubscribeToken, unsubscribed_at AS unsubscribedAt FROM newsletter_subscriber WHERE email = ?",
        )
          .bind(email)
          .first()

        return Response.json(subscriber)
      }

      return Response.json({ error: "A test email address is required" }, { status: HTTP.STATUS.BAD_REQUEST })
    },
  },
] as const satisfies readonly E2e["workerEntry"][]
