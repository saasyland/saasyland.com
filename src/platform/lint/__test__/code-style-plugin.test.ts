import {
  namedArguments,
  noComments,
  noMultilineTernary,
  noUndefinedBranch,
  noUndefinedFallback,
  routeOptionOrder,
  statementSpacing,
  zodNamespaceImport,
} from "~/src/platform/lint/code-style-plugin"
import { createRuleTester } from "~/src/platform/testing/lib/rule-tester"

const tester = createRuleTester()

const comment = { messageId: "comment" }
const directive = { messageId: "directive" }
const multiline = { messageId: "multiline" }
const fallback = { messageId: "fallback" }
const ternary = { messageId: "ternary" }
const returned = { messageId: "return" }
const zodImport = { messageId: "import" }
const order = { messageId: "order" }
const named = { messageId: "named" }

tester.run("no-comments", noComments, {
  invalid: [
    { code: "// a comment that starts in lower case\nconst first = 1", errors: [comment] },
    { code: "// A capitalised comment on its own line\nconst first = 1", errors: [comment] },
    { code: "const first = 1 // A comment after code", errors: [comment] },
    { code: "/** A JSDoc block */\nconst first = 1", errors: [comment] },
    { code: "/* A block comment */ const first = 1", errors: [comment] },
    { code: "const Panel = () => <div>{/* A comment in JSX */}</div>", errors: [comment] },
    { code: "// TODO fix this later\nconst first = 1", errors: [comment] },
    { code: '/// <reference types="vite/client" />\nconst first = 1', errors: [comment] },
    { code: "// @ts-expect-error A described expectation\nconst first: string = 1", errors: [directive] },
    { code: "// @ts-ignore\nconst first: string = 1", errors: [directive] },
    { code: "// @ts-nocheck\nconst first = 1", errors: [directive] },
    { code: "/** @ts-ignore */\nconst first: string = 1", errors: [directive] },
    { code: "// oxlint-disable-next-line no-magic-numbers\nconst first = 2", errors: [directive] },
    { code: "// eslint-disable-next-line no-magic-numbers\nconst first = 2", errors: [directive] },
    { code: "const first = 1\n// A first comment\n/* A second comment */", errors: [comment, comment] },
    {
      code: "// https://github.com/TanStack/router/issues/8933\n// The router drops the hash\nconst first = 1",
      errors: [comment, comment],
    },
    { code: "// https://saasyland.com/docs\n// https://saasyland.com/roadmap\nconst first = 1", errors: [comment, comment] },
    { code: "/*\n * https://saasyland.com/docs\n */\nconst first = 1", errors: [comment] },
    { code: "// The router drops the hash when it redirects, read https://saasyland.com/docs\nconst first = 1", errors: [comment] },
    { code: "// https://saasyland.com/docs explains why\nconst first = 1", errors: [comment] },
    { code: "// http://saasyland.com/docs\nconst first = 1", errors: [comment] },
    { code: "// /blog/ai-coding-agent-guardrails\nconst first = 1", errors: [comment] },
    { code: "// TODO: https://github.com/saasyland/saasyland.com/issues/1\nconst first = 1", errors: [comment] },
    { code: "// oxlint-disable-next-line https://saasyland.com/docs\nconst first = 2", errors: [directive] },
    { code: "/* v8 ignore next */\nconst first = 2", errors: [directive] },
    { code: "// v8 ignore next https://vitest.dev/guide/coverage\nconst first = 2", errors: [directive] },
    { code: "/* istanbul ignore else -- @preserve */\nconst first = 2", errors: [directive] },
    { code: "/* c8 ignore start */\nconst first = 2\n/* c8 ignore stop */", errors: [directive, directive] },
    { code: "// node:coverage ignore next\nconst first = 2", errors: [directive] },
    { code: "const first = 2 /* Keep it, v8 ignore file https://vitest.dev/guide/coverage */", errors: [directive] },
  ],
  valid: [
    "#!/usr/bin/env bun\nconst first = 1",
    "#!/usr/bin/env bun\n// https://github.com/TanStack/router/issues/8933\nconst first = 1",
    "// See /docs/conventions/code-style#comments\nconst first = 1",
    "const first = 1 /* Upstream bug: https://github.com/oxc-project/oxc/issues/1 */",
    "const Link = () => <a>{/* https://saasyland.com/docs/conventions */}</a>",
    "const url = 'https://saasyland.com/docs'",
    String.raw`const pattern = /^\/\/ /u`,
    "const glob = 'src/**/*.ts'",
    "const template = `// a template /* that is not a comment */`",
    "const Link = () => <a href='https://saasyland.com'>https://saasyland.com // not a comment</a>",
  ],
})

tester.run("no-multiline-ternary", noMultilineTernary, {
  invalid: [
    { code: "const label = isOpen\n  ? 'close'\n  : 'open'", errors: [multiline] },
    { code: "const Panel = ({ isOpen }) => <div>{isOpen ? (\n  <Close />\n) : (\n  <Open />\n)}</div>", errors: [multiline] },
    { code: "const Panel = ({ isOpen }) => <div>{isOpen ? (\n  <Close />\n) : undefined}</div>", errors: [multiline] },
    { code: "const classes = cn('base', isOpen\n  ? 'block'\n  : 'hidden')", errors: [multiline] },
    { code: "const text = (node) => isLiteral(node) ? node.value : children(node)\n  .map(textOf)\n  .join(' ')", errors: [multiline] },
    { code: "const size = isLarge ? 2 : isMedium\n  ? 1\n  : 0", errors: [multiline, multiline] },
  ],
  valid: [
    "const label = isOpen ? 'close' : 'open'",
    "const Save = ({ course }) => <button>{t(course === undefined ? 'create' : 'save')}</button>",
    "const classes = cn('base', { block: isOpen, hidden: !isOpen })",
    "const Panel = ({ isOpen }) => <div>{isOpen && (\n  <Close />\n)}</div>",
    "const pick = (value) => {\n  if (value === undefined) {\n    return 'none'\n  }\n\n  return value\n}",
  ],
})

tester.run("no-undefined-fallback", noUndefinedFallback, {
  invalid: [
    { code: "const redirect = params.get('redirect') ?? undefined", errors: [fallback] },
    { code: "const user = { name: row.name ?? undefined }", errors: [fallback] },
    { code: "save(session?.user ?? undefined)", errors: [fallback] },
  ],
  valid: [
    "const redirect = searchParam(callbackPathSchema)",
    "const count = row.count ?? 0",
    "const name = row.name ?? defaultName",
    "const label = row.label ?? 'none'",
  ],
})

tester.run("no-undefined-branch", noUndefinedBranch, {
  invalid: [
    { code: "const load = (id) => (id === MODULE_ID ? source : undefined)", errors: [ternary] },
    { code: "const label = isEmpty ? undefined : text", errors: [ternary] },
    { code: "const Panel = ({ isOpen }) => <div>{isOpen ? <Close /> : null}</div>", errors: [ternary] },
    { code: "const owner = isShared ? null : user", errors: [ternary] },
    { code: "const size = isLarge ? 2 : isMedium ? 1 : undefined", errors: [ternary] },
    { code: "const pick = (value) => {\n  if (value === '') {\n    return undefined\n  }\n\n  return value\n}", errors: [returned] },
    { code: "function nothing() {\n  return undefined\n}", errors: [returned] },
  ],
  valid: [
    "const label = isOpen ? 'close' : 'open'",
    "const load = { filter: { id: MODULE_ID }, handler: () => source }",
    "const Panel = ({ isOpen }) => <div>{isOpen && <Close />}</div>",
    "const name = user?.name ?? 'guest'",
    "const isMissing = value === undefined ? 'missing' : 'present'",
    "const pick = (values) => values.find((value) => value.length > 0)",
    "const stop = (event) => {\n  if (event.defaultPrevented) {\n    return\n  }\n\n  event.preventDefault()\n}",
    "const read = (value) => {\n  return value\n}",
    "const pattern = isStrict ? /^null$/u : /null/u",
    "type Maybe<T> = T extends string ? T : undefined",
  ],
})

tester.run("zod-namespace-import", zodNamespaceImport, {
  invalid: [
    { code: 'import zod from "zod/v4"', errors: [zodImport] },
    { code: 'import * as zod from "zod/v4"', errors: [zodImport] },
    { code: 'import zod from "zod"', errors: [zodImport] },
    { code: 'import { z } from "zod"', errors: [zodImport] },
    { code: 'import { ZodError } from "zod"', errors: [zodImport] },
    { code: 'import * as z from "zod"', errors: [zodImport] },
    { code: 'import type { ZodType } from "zod"', errors: [zodImport] },
    { code: 'import { z } from "zod/mini"', errors: [zodImport] },
  ],
  valid: [
    'import * as zod from "zod"',
    'import type * as zod from "zod"',
    'import { zodResolver } from "zod-form-adapter"',
    'import { createServerFn } from "@tanstack/react-start"',
  ],
})

tester.run("route-option-order", routeOptionOrder, {
  invalid: [
    { code: 'export const Route = createFileRoute("/a")({ head: ({ loaderData }) => loaderData, loader: () => ({}) })', errors: [order] },
    {
      code: 'export const Route = createFileRoute("/a")({ loader: ({ deps }) => deps, loaderDeps: ({ search }) => search })',
      errors: [order],
    },
    {
      code: 'export const Route = createFileRoute("/a")({ component: Page, loader: () => ({}), validateSearch: schema })',
      errors: [order],
    },
    { code: "export const Route = createRootRouteWithContext()({ head: () => ({}), beforeLoad: () => ({}) })", errors: [order] },
    { code: "const route = createRoute({ getParentRoute, scripts: () => [], headers: () => ({}), loader: () => ({}) })", errors: [order] },
    { code: "const root = createRootRoute({ head: () => ({}), validateSearch: schema, loader: () => ({}) })", errors: [order, order] },
  ],
  valid: [
    'export const Route = createFileRoute("/a")({ validateSearch: schema, component: Page, loaderDeps: ({ search }) => search, beforeLoad: guard, loader: () => ({}), head: pageHead(ROUTES.A), pendingComponent: Pending })',
    'export const Route = createFileRoute("/a")({ component: Page, head: () => ({}) })',
    'export const Route = createFileRoute("/a")({ ...shared, loader: () => ({}), headers: () => ({}), head: () => ({}) })',
    "const options = { head: () => ({}), loader: () => ({}) }",
    'const result = configure("/a")({ head: () => ({}), loader: () => ({}) })',
  ],
})

const afterBlock = { messageId: "afterBlock" }
const beforeChecked = { messageId: "beforeChecked" }
const beforeReturn = { messageId: "beforeReturn" }
const betweenMembers = { messageId: "betweenMembers" }

tester.run("statement-spacing", statementSpacing, {
  invalid: [
    {
      code: "const route = (path) => {\n  if (path === '/') {\n    home()\n  }\n  other()\n}",
      errors: [afterBlock],
      output: "const route = (path) => {\n  if (path === '/') {\n    home()\n  }\n\n  other()\n}",
    },
    {
      code: "for (const item of items) {\n  add(item)\n}\ndone()",
      errors: [afterBlock],
      output: "for (const item of items) {\n  add(item)\n}\n\ndone()",
    },
    {
      code: "const total = (items) => {\n  const sum = items.reduce(add, 0)\n  return sum\n}",
      errors: [beforeReturn],
      output: "const total = (items) => {\n  const sum = items.reduce(add, 0)\n\n  return sum\n}",
    },
    {
      code: "const serve = (url) => {\n  const { pathname } = url\n  const handler = find(pathname)\n  if (handler) {\n    run(handler)\n  }\n}",
      errors: [beforeChecked],
      output:
        "const serve = (url) => {\n  const { pathname } = url\n\n  const handler = find(pathname)\n  if (handler) {\n    run(handler)\n  }\n}",
    },
    {
      code: "const worker = {\n  fetch() {\n    return respond()\n  },\n  scheduled() {\n    return run()\n  },\n}",
      errors: [betweenMembers],
      output: "const worker = {\n  fetch() {\n    return respond()\n  },\n\n  scheduled() {\n    return run()\n  },\n}",
    },
    {
      code: "const handlers = {\n  onOpen: () => {\n    open()\n  },\n  label: 'open',\n}",
      errors: [betweenMembers],
      output: "const handlers = {\n  onOpen: () => {\n    open()\n  },\n\n  label: 'open',\n}",
    },
    {
      code: "class Page {\n  open() {\n    go()\n  }\n  close() {\n    leave()\n  }\n}",
      errors: [betweenMembers],
      output: "class Page {\n  open() {\n    go()\n  }\n\n  close() {\n    leave()\n  }\n}",
    },
    {
      code: "switch (kind) {\n  case 'a':\n    log(kind)\n    return 1\n}",
      errors: [beforeReturn],
      output: "switch (kind) {\n  case 'a':\n    log(kind)\n\n    return 1\n}",
    },
    {
      code: "class Cache {\n  static {\n    if (ready) {\n      load()\n    }\n    start()\n  }\n}",
      errors: [afterBlock],
      output: "class Cache {\n  static {\n    if (ready) {\n      load()\n    }\n\n    start()\n  }\n}",
    },
    {
      code: "if (ready) {\n  start()\n}\n// https://example.com/why\nfinish()",
      errors: [afterBlock],
      output: "if (ready) {\n  start()\n}\n\n// https://example.com/why\nfinish()",
    },
  ],
  valid: [
    "const read = (value) => {\n  return value\n}",
    "const total = (items) => {\n  const sum = items.reduce(add, 0)\n\n  return sum\n}",
    "if (ready) start()\nfinish()",
    "if (ready) {\n  start()\n}\n\nfinish()",
    "const first = () => {\n  const value = read()\n  if (value) {\n    use(value)\n  }\n}",
    "const pick = () => {\n  const a = read()\n  const b = load()\n  if (ready) {\n    use(a, b)\n  }\n}",
    "const resolve = (request) => {\n  const url = new URL(request.url)\n  const { pathname } = url\n\n  if (ignored(pathname)) {\n    skip()\n  }\n}",
    "const point = {\n  x: 1,\n  y: {\n    z: 2,\n  },\n}",
    "const pair = { add: (a, b) => a + b, sub: (a, b) => a - b }",
    "const actions = {\n  open: () => go(),\n  close: () => leave(),\n}",
    "class Point {\n  x = 0\n  y = 0\n}",
    "switch (kind) {\n  case 'a':\n    return 1\n}",
    "const run = () => { step(); return done() }",
  ],
})

tester.run("named-arguments", namedArguments, {
  invalid: [
    { code: "function serve(request, env) {\n  return respond(request, env)\n}", errors: [named] },
    { code: "const serve = (request, env) => respond(request, env)", errors: [named] },
    { code: "const serve = async function (request, env) {\n  return respond(request, env)\n}", errors: [named] },
    { code: "const serve = (request, ...handlers) => handlers.find(request)", errors: [named] },
    { code: "const serve = (request, env) => respond(request, env)\nserve(request, env)\nexport { serve }", errors: [named] },
    { code: "class Store {\n  save(key, value) {\n    return write(key, value)\n  }\n}", errors: [named] },
    { code: "const format = {\n  date(value, locale) {\n    return value.toLocaleDateString(locale)\n  },\n}", errors: [named] },
    { code: "const format = { date: (value, locale) => value.toLocaleDateString(locale) }", errors: [named] },
    { code: "const sender = () => ({ send: (to, body) => deliver(to, body) })", errors: [named] },
    { code: "class Store {\n  handlers = { save: (key, value) => write(key, value) }\n}", errors: [named] },
    { code: "const formats = [{ date: (value, locale) => value.toLocaleDateString(locale) }]", errors: [named] },
    { code: "const format = enabled && { date: (value, locale) => value.toLocaleDateString(locale) }", errors: [named] },
    { code: "const format = { ...defaults, date: (value, locale) => value.toLocaleDateString(locale) }", errors: [named] },
    { code: "const Store = class {\n  save(key, value) {\n    return write(key, value)\n  }\n}", errors: [named] },
    { code: "const canUpgrade = (license: License, tier: Tier): boolean => license.tier < tier", errors: [named] },
    { code: "const prepare = (query, values) => bind(query, values)\ntype Statement = ReturnType<typeof prepare>", errors: [named] },
    { code: "function prepare(query, values) {\n  return bind(query, values)\n}\nlet statement: typeof prepare", errors: [named] },
    {
      code: 'import { foldInSequence } from "~/src/lib/sequence"\nfoldInSequence({ step: (total, item) => total + item })',
      errors: [named],
    },
    { code: "const run = ({ step }) => step\nconst add = (total, item) => total + item\nrun({ step: add })", errors: [named] },
    { code: "const render = (node, context) => node\nconst handler = HANDLERS[name] ?? render", errors: [named] },
    {
      code: 'const stylesheet = (href, attributes) => link(href, attributes)\nconst cases = [["a stylesheet", stylesheet]]',
      errors: [named],
    },
    {
      code: 'import type { Fill } from "~/src/modules/license/license.rewrite"\nconst fills: Readonly<Record<string, Fill>> = { price: (element, value) => element.replace(value) }',
      errors: [named],
    },
    {
      code: "type Fill = (element: Element, value: string) => void\nconst fill: Fill = (element, value) => element.replace(value)",
      errors: [named],
    },
    {
      code: "const fills: Partial<Record<string, (element: Element, value: string) => void>> = { price: (element, value) => element.replace(value) }",
      errors: [named],
    },
    { code: "const stats = [{ prefetch: (client, range) => client.fetch(range) }] as const", errors: [named] },
    {
      code: 'import { DataGrid } from "~/src/presentation/components/custom/data-grid"\nconst onMove = (from, to) => move(from, to)\nconst Table = () => <DataGrid onMove={onMove} />',
      errors: [named],
    },
    { code: "class Base {}\nclass Store extends Base {\n  save(key, value) {\n    return write(key, value)\n  }\n}", errors: [named] },
    { code: "interface Repository {}\nconst store = { save: (key, value) => write(key, value) } satisfies Repository", errors: [named] },
    { code: "const serve = (request, env) => respond(request, env)", errors: [named], options: [{ allowOwnSignatures: true }] },
    {
      code: 'import type * as Sorting from "~/src/lib/sort-order"\nconst byValue: Sorting.Comparator = (first, second) => first - second',
      errors: [named],
    },
    {
      code: 'import { Grid } from "~/src/presentation/components/custom/grid"\nconst onMove = (from, to) => move({ from, to })\nconst Table = () => <Grid.Body onMove={onMove} />',
      errors: [named],
    },
    {
      code: 'import { List } from "~/src/presentation/components/custom/list"\nconst render = (item, index) => item.at(index)\nconst Items = () => <List>{render}</List>',
      errors: [named],
    },
    { code: "class Store {\n  constructor() {\n    this.handlers = { save: (key, value) => write(key, value) }\n  }\n}", errors: [named] },
    { code: "interface Wrapped<T> {}\nconst run: Wrapped<string> = { inner: (first, second) => first }", errors: [named] },
    { code: "const handlers: { save(key: string, value: string): void } = { save: (key, value) => write(key, value) }", errors: [named] },
    {
      code: "const handlers: { readonly save: (key: string, value: string) => void } = { save: (key, value) => write(key, value) }",
      errors: [named],
    },
    { code: "interface Steps {}\nconst steps: readonly Steps[] = [{ add: (total, item) => total + item }]", errors: [named] },
    { code: "type Rewrite = (page, context) => Response\nconst rewrite = ((page, context) => page) satisfies Rewrite", errors: [named] },
    { code: "type Rewrite = (page, context) => Response\nconst rewrite = ((page, context) => page) as Rewrite", errors: [named] },
    { code: "interface Rewrite {}\nconst rewrites: readonly Rewrite[] = [(page, context) => page]", errors: [named] },
    { code: "const steps = [, (total, item) => total + item]", errors: [named] },
    {
      code: "const cache = { get: ((key, type) => read({ key, type })) satisfies (key: string, type: string) => unknown }",
      errors: [named],
    },
  ],
  valid: [
    "class Store {\n  handlers: Handlers = { save: (key, value) => write(key, value) }\n}",
    "const formats: Formats = [{ date: (value, locale) => value.toLocaleDateString(locale) }]",
    "const formats: Formats = { ...{ date: (value, locale) => value.toLocaleDateString(locale) } }",
    "const serve = ({ env, request }) => respond({ env, request })",
    "function close(this: Window, event) {\n  return event\n}",
    "items.map((item, index) => item.at(index))",
    "const Form = () => <form onSubmit={(event, data) => save(data)} />",
    "const byName = (first, second) => first.name.localeCompare(second.name)\nitems.toSorted(byName)",
    "function byName(first, second) {\n  return first.name.localeCompare(second.name)\n}\nconst sorted = items.toSorted(byName)",
    "const serve: Handler = (request, env) => respond(request, env)",
    "export default {\n  fetch(request, env) {\n    return respond(request, env)\n  },\n}",
    "const worker = {\n  fetch(request, env) {\n    return respond(request, env)\n  },\n} satisfies Worker",
    "const plugin = definePlugin({ transform: (code, id) => code })",
    "const sender = (): Sender => ({ send: (to, body) => deliver(to, body) })",
    "function sender(): Sender {\n  return { send: (to, body) => deliver(to, body) }\n}",
    "class Store extends Base {\n  save(key, value) {\n    return write(key, value)\n  }\n}",
    "class Store implements Repository {\n  save(key, value) {\n    return write(key, value)\n  }\n}",
    "class Store {\n  get size() {\n    return 1\n  }\n}",
    "vi.fn((media) => ({ addEventListener: (type, listener) => listeners.add(listener), media }))",
    "vi.fn(function () {\n  return { setAttribute: (name, value) => attributes.set(name, value) }\n})",
    "const canUpgrade = (license: License, tier: Tier): license is Upgradable => license.tier < tier",
    "function isStatus(error: unknown, status: number): error is HttpError {\n  return error instanceof HttpError && error.status === status\n}",
    'import { useMutation } from "@tanstack/react-query"\nuseMutation({ onSuccess: (data, variables) => save({ data, variables }) })',
    'import { RuleTester } from "eslint"\nRuleTester.it = (name, test) => run({ name, test })',
    "new Proxy(target, { get: (object, key) => object[key] })",
    'type Comparator<T> = NonNullable<Parameters<T[]["toSorted"]>[0]>\nconst byName: Comparator<User> = (first, second) => first.name.localeCompare(second.name)',
    'import { Button } from "~/src/presentation/components/shadcn/button"\nconst Form = () => <Button onPress={(event, extra) => save({ event, extra })} />',
    {
      code: 'import { foldInSequence } from "~/src/lib/sequence"\nconst add = (total, item) => total + item\nfoldInSequence({ step: add })',
      options: [{ allowOwnSignatures: true }],
    },
    { code: "const stats = [{ prefetch: (client, range) => client.fetch(range) }] as const", options: [{ allowOwnSignatures: true }] },
    'import type { QueryOptions } from "@tanstack/react-query"\ntype ShouldRetry = Exclude<QueryOptions["retry"], boolean | number>\nconst retry: ShouldRetry = (count, error) => count < 3',
    'import type { ExportedHandler } from "@cloudflare/workers-types"\ninterface Wrapped<T> {}\nconst worker: Wrapped<ExportedHandler> = { fetch: (request, env) => respond({ env, request }) }',
    "const options: { readonly retries: number; readonly label } = { compare: (first, second) => first - second }",
    "const onMove = (from, to) => move({ from, to })\nconst Table = () => <div onPointerMove={onMove} />",
    "const { compare } = options\nconst byName = (first, second) => compare(first, second)\nitems.toSorted(byName)",
    {
      code: "type Comparator = (first: number, second: number) => number\nconst byValue: Comparator = (first, second) => first - second",
      options: [{ allowOwnSignatures: true }],
    },
    "const fetch = ((request, env) => respond({ env, request })) satisfies ExportedHandlerFetchHandler",
    "const handlers: Handlers = [(request, env) => respond({ env, request })]",
    "const steps = [((first, second) => first - second) satisfies Comparator, ...defaults, limit]",
    'const cache = { put: ((key, value) => write({ key, value })) satisfies KVNamespace["put"] }',
  ],
})
