import { globSync, readFileSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"

const SOURCE_FILES = globSync("src/**/*.{ts,tsx}", { exclude: ["src/**/__test__/**", "src/lib/testing/**"] })
const SERVER_FUNCTION = "createServerFn("
const HANDLER = ".handler("
const REQUEST_MIDDLEWARE = /\.middleware\(\[[^\]]*?(?:\bauthorized\(|\bsignedIn\b|\bwithRequest\b|\bwithRateLimit\()/u

const unguardedChains = (source: string): string[] =>
  source
    .split(SERVER_FUNCTION)
    .slice(1)
    .map((chain) => chain.slice(0, chain.indexOf(HANDLER) + HANDLER.length))
    .filter((chain) => !chain.endsWith(HANDLER) || !REQUEST_MIDDLEWARE.test(chain))

describe("server function middleware", () => {
  it.each([
    'createServerFn({ method: "GET" }).handler(() => env.SECRET)',
    'createServerFn({ method: "POST" }).middleware([logged]).handler(() => 1)',
    'createServerFn({ method: "POST" }).validator((input) => input)',
  ])("finds a chain that runs none of signedIn, authorized(...), withRequest and withRateLimit(...): %s", (source) => {
    expect(unguardedChains(source)).toHaveLength(1)
  })

  it.each([
    'createServerFn({ method: "GET" })\n  .middleware([withRequest])\n  .handler(() => 1)',
    'createServerFn({ method: "GET" }).middleware([authorized({ blog: ["read"] })]).handler(() => 1)',
    'createServerFn({ method: "POST" }).middleware([withRateLimit({ ...RATE_LIMIT.LIMITS.SENSITIVE, mutationKey: ACCOUNT.MUTATION_KEYS.UNLINK }), signedIn]).handler(() => 1)',
  ])("passes a chain that runs one of them first: %s", (source) => {
    expect(unguardedChains(source)).toStrictEqual([])
  })

  it("runs on every server function in src, so none answers without error handling or its checks", () => {
    expect(SOURCE_FILES.filter((file) => unguardedChains(readFileSync(file, "utf8")).length > 0)).toStrictEqual([])
  })
})
