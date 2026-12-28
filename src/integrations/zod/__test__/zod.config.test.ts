import { describe, expect, it } from "vite-plus/test"
import * as zod from "zod"

import "~/src/integrations/zod/zod.config"

describe("the Zod configuration", () => {
  it("parses without compiling code, so zod never probes for eval under a strict Content Security Policy", () => {
    expect(zod.config().jitless).toBe(true)
  })
})
