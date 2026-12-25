import { HTTP_STATUS } from "~/src/modules/_core/constants/api"

import { TEST_WORKER_KIND, type TestWorkerEntry } from "~/e2e/data/worker"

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

      return Response.json({ error: "A test email address is required" }, { status: HTTP_STATUS.BAD_REQUEST })
    },
  },
] as const satisfies readonly TestWorkerEntry[]
