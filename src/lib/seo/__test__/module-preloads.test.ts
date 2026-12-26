import { type Manifest, type RouterManagedTag, rootRouteId } from "@tanstack/react-router"
import { describe, expect, it } from "vite-plus/test"

import { CONTENT_TYPE } from "~/src/modules/_core/constants/api"
import { ENTRY_PRELOAD_PRIORITY, MODULE_PRELOAD } from "~/src/modules/_core/constants/preload"

import { stripDependencyPreloads } from "~/src/lib/seo/module-preloads"

const ENTRY = "/_build/index-NYoZ0-AK.js"
const DEPENDENCIES = ["/_build/react-DlmbjZJV.js", "/_build/courses-B1yvD2kQ.js"]

const MANIFEST: Manifest = {
  routes: {
    "/_site/_marketing/courses/": { preloads: DEPENDENCIES },
    [rootRouteId]: {
      preloads: [ENTRY, ...DEPENDENCIES],
      scripts: [{ attrs: { async: true, src: ENTRY, type: "module" } }, { children: "window.inline = true" }],
    },
  },
}

const preload = (href: string): RouterManagedTag => ({ attrs: { fetchPriority: "high", href, rel: MODULE_PRELOAD }, tag: "link" })

const PAGE_TAGS: RouterManagedTag[] = [
  { attrs: { charSet: "utf8" }, tag: "meta" },
  { children: "Courses", tag: "title" },
  { attrs: { href: "/_build/globals-Cq3Vr0hD.css", rel: "stylesheet" }, tag: "link" },
  { attrs: { as: "font", href: "/fonts/caa3a2e1cccd8315-s.p.0wgildi0cnwt9.woff2", rel: "preload" }, tag: "link" },
  { attrs: { type: CONTENT_TYPE.LD_JSON }, children: "{}", tag: "script" },
  { children: ":root{}", tag: "style" },
]

describe("stripDependencyPreloads", () => {
  it("keeps only the page's entry script hint, at low priority, and drops every dependency hint", () => {
    const tags = stripDependencyPreloads({
      manifest: MANIFEST,
      tags: [preload(ENTRY), ...DEPENDENCIES.map((href) => preload(href)), ...PAGE_TAGS],
    })

    expect(tags).toStrictEqual([
      { attrs: { fetchPriority: ENTRY_PRELOAD_PRIORITY, href: ENTRY, rel: MODULE_PRELOAD }, tag: "link" },
      ...PAGE_TAGS,
    ])
  })

  it("keeps every other tag in its order", () => {
    expect(stripDependencyPreloads({ manifest: MANIFEST, tags: PAGE_TAGS })).toStrictEqual(PAGE_TAGS)
  })

  it("keeps no hint when the page has no manifest to name its entry script", () => {
    expect(stripDependencyPreloads({ manifest: undefined, tags: [preload(ENTRY), ...PAGE_TAGS] })).toStrictEqual(PAGE_TAGS)
  })
})
