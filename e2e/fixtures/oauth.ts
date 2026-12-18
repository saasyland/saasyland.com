import type { Page } from "@playwright/test"

const authorizationPage = ({ approval, provider }: { readonly approval: URL; readonly provider: string }): string => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>${provider} authorization test double</title>
  </head>
  <body>
    <script>
      window.location.replace(${JSON.stringify(approval.toString())})
    </script>
  </body>
</html>`

export const serveAuthorization = async ({
  approve,
  authorizeUrl,
  page,
  provider,
}: {
  readonly approve: (authorize: URL) => URL
  readonly authorizeUrl: string
  readonly page: Page
  readonly provider: string
}): Promise<void> => {
  await page.route(authorizeUrl, async (route) => {
    await route.fulfill({ body: authorizationPage({ provider, approval: approve(new URL(route.request().url())) }), contentType: "text/html" })
  })
}
