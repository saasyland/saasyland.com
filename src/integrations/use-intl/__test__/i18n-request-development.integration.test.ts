import { getRequest } from "@tanstack/react-start/server"
import { expect, it, vi } from "vite-plus/test"

import { loadNamespace } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { createTestRequestUrl } from "~/src/lib/testing/lib/test-request"

it("loads locale namespaces directly from the Vite module graph", async () => {
  vi.mocked(getRequest).mockReturnValue(new Request(createTestRequestUrl("/pl-PL")))
  const messages = await loadNamespace({ locale: getCurrentLocale(), namespace: "pages.landing" })

  expect(messages).toHaveProperty("metadata.description")
})
