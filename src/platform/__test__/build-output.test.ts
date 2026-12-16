import { expect, it } from "vite-plus/test"

import { CLIENT_DIR, SERVER_DIR, listPrerenderedPages } from "~/src/platform/build-output"
import { createContentDirectory } from "~/src/platform/testing/lib/content-directory"

it("names the deployed Worker's static files and bundle folders in Cloudflare's build output, relative to the project", () => {
  expect(CLIENT_DIR).toBe(".cloudflare/output/v1/workers/default/assets")
  expect(SERVER_DIR).toBe(".cloudflare/output/v1/workers/default/bundle")
})

it("lists the prerendered pages under a folder in code-unit order, leaving out every other file", () => {
  const directory = createContentDirectory({
    "_build/app.js": "",
    "blog/index.html": "",
    "docs/a/index.html": "",
    "docs/index.html": "",
    "index.html": "",
    "robots.txt": "",
  })

  expect(listPrerenderedPages(directory)).toStrictEqual(["blog/index.html", "docs/a/index.html", "docs/index.html", "index.html"])
})

it("refuses a folder without prerendered pages, which means the build did not prerender", () => {
  const directory = createContentDirectory({ "robots.txt": "" })

  expect(() => listPrerenderedPages(directory)).toThrow(`No prerendered pages found under ${directory}.`)
})
