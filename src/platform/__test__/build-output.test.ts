import { expect, it } from "vite-plus/test"

import { CLIENT_DIR, SERVER_DIR } from "~/src/platform/build-output"

it("names the deployed Worker's static files and bundle folders in Cloudflare's build output, relative to the project", () => {
  expect(CLIENT_DIR).toBe(".cloudflare/output/v1/workers/default/assets")
  expect(SERVER_DIR).toBe(".cloudflare/output/v1/workers/default/bundle")
})
