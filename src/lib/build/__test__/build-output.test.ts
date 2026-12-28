import { getWorkerAssetsDir, getWorkerBundleDir } from "@cloudflare/build-output-utils"
import { relative } from "node:path"
import { describe, expect, it } from "vite-plus/test"

import { BUILD } from "~/src/modules/_core/constants/build"

import { listPrerenderedPages } from "~/src/lib/build/build-output"
import { createContentDirectory } from "~/src/lib/testing/lib/content-directory"

describe(listPrerenderedPages, () => {
  it("names the deployed Worker's static files and bundle folders in Cloudflare's build output, relative to the project", () => {
    const root = process.cwd()

    expect(BUILD.CLIENT_DIRECTORY).toBe(relative(root, getWorkerAssetsDir(root)))
    expect(BUILD.SERVER_DIRECTORY).toBe(relative(root, getWorkerBundleDir(root)))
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
})
