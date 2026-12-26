import { HTTP_STATUS } from "~/src/modules/_core/constants/api"

import { getSentEmails } from "~/src/lib/testing/mocks/resend"

import { TEST_WORKER_KIND, type TestWorkerEntry } from "~/e2e/data/worker"

export const RESEND_TEST_WORKER = [
  {
    kind: TEST_WORKER_KIND.ENDPOINT,
    path: "/__test/emails",

    respond: ({ url }) => {
      const recipient = url.searchParams.get("to") ?? ""
      if (recipient === "") {
        return Promise.resolve(Response.json({ error: "An email recipient is required" }, { status: HTTP_STATUS.BAD_REQUEST }))
      }

      return Promise.resolve(Response.json(getSentEmails(recipient)))
    },
  },
] as const satisfies readonly TestWorkerEntry[]
