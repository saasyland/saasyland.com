import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { afterEach, describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { FILE_SIZE } from "~/src/modules/_core/constants/file-size"
import { PERFORMANCE } from "~/src/modules/_core/constants/performance"
import { STATIC_FILES } from "~/src/modules/_core/constants/static-files"

import { describeBudgets, measurePage, pageKindOf, verifyPageBudgets } from "~/src/lib/build/page-budgets"

const ENTRY_SCRIPT = `${STATIC_FILES.PATH_PREFIX.BUILD}entry.js`
const ROUTE_SCRIPT = `${STATIC_FILES.PATH_PREFIX.BUILD}route.js`
const ENTRY_SCRIPT_BYTES = 3 * FILE_SIZE.BYTES_PER_KILOBYTE
const ROUTE_SCRIPT_BYTES = FILE_SIZE.BYTES_PER_KILOBYTE
const SCRIPT_BYTES: Readonly<Record<string, number>> = { [ENTRY_SCRIPT]: ENTRY_SCRIPT_BYTES, [ROUTE_SCRIPT]: ROUTE_SCRIPT_BYTES }
const ROUTER_STATE = `$_TSR.router=($R=>$R[0]={manifest:{routes:{__root__:{preloads:["${ENTRY_SCRIPT}","${ROUTE_SCRIPT}"]}}},queries:[{queryKey:["${I18N.MESSAGES.QUERY_KEY.join(",")}","en-US","common"]},{queryKey:["${I18N.MESSAGES.QUERY_KEY.join(",")}","en-US","errors"]},{queryKey:["session"]}]})($R=[])`
const PAGE_ELEMENTS = ["html", "head", "body", "main", "p", "p"]
const DOCUMENT_ELEMENTS = ["html", "head", "body"]
const STATIC_ELEMENTS = [...DOCUMENT_ELEMENTS, "p"]
const PARSED_ELEMENTS = [...DOCUMENT_ELEMENTS, "template", "p"]
const PAGE = `<!doctype html><html><head><style>p{color:red}</style><script>${ROUTER_STATE}</script></head><body><!-- <p>skipped</p> --><main><p>One</p><p>Two</p></main><script type="module" src="${ENTRY_SCRIPT}"></script></body></html>`

const CLOSEST_SHARE = 0.9
const OTHER_SHARE = 0.5

const scriptBytes = (path: string): number => SCRIPT_BYTES[path] ?? 0

const clients: string[] = []

const clientWith = (pages: Readonly<Record<string, string>>): string => {
  const client = mkdtempSync(join(tmpdir(), "page-budgets-"))
  clients.push(client)

  for (const [file, content] of Object.entries({
    ...pages,
    ...Object.fromEntries(Object.entries(SCRIPT_BYTES).map(([path, bytes]) => [path, "x".repeat(bytes)])),
  })) {
    mkdirSync(dirname(join(client, file)), { recursive: true })
    writeFileSync(join(client, file), content)
  }

  return client
}

afterEach(() => {
  for (const client of clients.splice(0)) {
    rmSync(client, { force: true, recursive: true })
  }
})

describe("page kinds", () => {
  it.each([
    ["index.html", PERFORMANCE.PAGE.KIND.HOME],
    ["pl-PL/index.html", PERFORMANCE.PAGE.KIND.HOME],
    ["docs/index.html", PERFORMANCE.PAGE.KIND.DOCS],
    ["de-DE/docs/conventions/components/index.html", PERFORMANCE.PAGE.KIND.DOCS],
    ["docs/project/changelog/index.html", PERFORMANCE.PAGE.KIND.CHANGELOG],
    ["uk-UA/docs/project/changelog/page/2/index.html", PERFORMANCE.PAGE.KIND.CHANGELOG],
    ["blog/index.html", PERFORMANCE.PAGE.KIND.BLOG_INDEX],
    ["ja-JP/blog/page/3/index.html", PERFORMANCE.PAGE.KIND.BLOG_INDEX],
    ["blog/vercel-vs-cloudflare/index.html", PERFORMANCE.PAGE.KIND.BLOG_POST],
    ["features/index.html", PERFORMANCE.PAGE.KIND.FEATURES],
    ["fr-FR/privacy/index.html", PERFORMANCE.PAGE.KIND.PAGE],
    ["documents/index.html", PERFORMANCE.PAGE.KIND.PAGE],
  ])("files %s as %s", (page, kind) => {
    expect(pageKindOf(page)).toBe(kind)
  })
})

describe("page measures", () => {
  it("counts the elements outside scripts, styles and comments, the router state, its message queries and each script the page names once", () => {
    const measures = measurePage({ html: Buffer.from(PAGE), scriptBytes })

    expect(measures).toMatchObject({
      elements: PAGE_ELEMENTS.length,
      messageQueries: 2,
      routerStateKilobytes: Buffer.byteLength(ROUTER_STATE) / FILE_SIZE.BYTES_PER_KILOBYTE,
      scriptKilobytes: (ENTRY_SCRIPT_BYTES + ROUTE_SCRIPT_BYTES) / FILE_SIZE.BYTES_PER_KILOBYTE,
    })
    expect(measures.brotliKilobytes).toBeGreaterThan(0)
  })

  it.each(["<p>Static</p>", "<script>self.ready=true</script><p>Static</p>"])("measures no router state or script in %s", (html) => {
    expect(measurePage({ html: Buffer.from(html), scriptBytes })).toMatchObject({
      elements: STATIC_ELEMENTS.length,
      messageQueries: 0,
      routerStateKilobytes: 0,
      scriptKilobytes: 0,
    })
  })

  it("reads the page as a browser parses it: tags in any case, an end tag with a space, comments and template content", () => {
    const html = `<!doctype html><HTML><HEAD><SCRIPT>${ROUTER_STATE}</SCRIPT ></HEAD><BODY><!-- <script>${ROUTER_STATE}</script> <p> --><TEMPLATE><p>Later</p></TEMPLATE><P>One</P></BODY></HTML>`

    expect(measurePage({ html: Buffer.from(html), scriptBytes })).toMatchObject({
      elements: PARSED_ELEMENTS.length,
      messageQueries: 2,
      routerStateKilobytes: Buffer.byteLength(ROUTER_STATE) / FILE_SIZE.BYTES_PER_KILOBYTE,
      scriptKilobytes: (ENTRY_SCRIPT_BYTES + ROUTE_SCRIPT_BYTES) / FILE_SIZE.BYTES_PER_KILOBYTE,
    })
  })

  it("counts a script that only a link names", () => {
    const html = `<link rel="modulepreload" href="${ROUTE_SCRIPT}"><p>Static</p>`

    expect(measurePage({ html: Buffer.from(html), scriptBytes }).scriptKilobytes).toBe(ROUTE_SCRIPT_BYTES / FILE_SIZE.BYTES_PER_KILOBYTE)
  })
})

describe("page budgets", () => {
  it("reports the heaviest page of each kind when every page is within its budget", () => {
    const report = verifyPageBudgets(clientWith({ "docs/a/index.html": "<p>A</p>", "docs/b/index.html": PAGE, "index.html": PAGE }))

    expect(report.pages).toBe(3)
    expect(report.heaviest.get(PERFORMANCE.PAGE.KIND.DOCS)).toStrictEqual(measurePage({ html: Buffer.from(PAGE), scriptBytes }))
    expect(report.heaviest.get(PERFORMANCE.PAGE.KIND.HOME)).toStrictEqual(measurePage({ html: Buffer.from(PAGE), scriptBytes }))
  })

  it("describes each kind by the measure closest to its budget", () => {
    const budget = PERFORMANCE.PAGE.BUDGETS.HOME
    const measures = {
      brotliKilobytes: budget.brotliKilobytes * OTHER_SHARE,
      elements: budget.elements * CLOSEST_SHARE,
      messageQueries: budget.messageQueries * OTHER_SHARE,
      routerStateKilobytes: budget.routerStateKilobytes * OTHER_SHARE,
      scriptKilobytes: budget.scriptKilobytes * OTHER_SHARE,
    }

    expect(describeBudgets({ heaviest: new Map([[PERFORMANCE.PAGE.KIND.HOME, measures]]), pages: 1 })).toBe(
      "HOME at 90% of its elements budget",
    )
  })

  it("names every page over its budget with the budget and the measures it exceeds", () => {
    const crowded = "<p>Item</p>".repeat(PERFORMANCE.PAGE.BUDGETS.PAGE.elements)

    expect(() => verifyPageBudgets(clientWith({ "index.html": PAGE, "terms/index.html": crowded }))).toThrow(
      `terms/index.html (PERFORMANCE.PAGE.BUDGETS.PAGE): elements ${PERFORMANCE.PAGE.BUDGETS.PAGE.elements + DOCUMENT_ELEMENTS.length} > ${PERFORMANCE.PAGE.BUDGETS.PAGE.elements}`,
    )
  })
})
