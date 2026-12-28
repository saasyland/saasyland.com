import { HTTP } from "~/src/modules/_core/constants/http"

import { getSentEmails } from "~/src/lib/testing/mocks/resend"

import { TEST_WORKER_KIND } from "~/e2e/data/worker"
import type { E2e } from "~/e2e/e2e.types"

export const RESEND_TEST_WORKER = [
  {
    kind: TEST_WORKER_KIND.ENDPOINT,
    path: "/__test/emails",

    respond: ({ url }) => {
      const recipient = url.searchParams.get("to")
      if (recipient) {
        return Promise.resolve(Response.json(getSentEmails(recipient)))
      }

      return Promise.resolve(Response.json({ error: "An email recipient is required" }, { status: HTTP.STATUS.BAD_REQUEST }))
    },
  },
] as const satisfies readonly E2e["workerEntry"][]
