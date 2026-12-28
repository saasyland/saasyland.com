import { describe, expect, it, vi } from "vite-plus/test"

import { runCf } from "~/src/integrations/cloudflare-workers/workers.cli"

import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"

import { createFakeExecutable } from "~/src/lib/testing/lib/fake-executable"

const useVp = (source: string) => {
  const fake = createFakeExecutable({ name: "vp", source })
  vi.stubEnv(PROGRAMS.VARIABLE.VP, fake.path)

  return fake
}

describe(runCf, () => {
  it.each([
    { environment: ENVIRONMENT.NAME.DEVELOPMENT, state: ["--local"] },
    { environment: ENVIRONMENT.NAME.TEST, state: ["--local", "--persist-to", ".cloudflare/test-state"] },
    { environment: ENVIRONMENT.NAME.PREVIEW, state: [] },
    { environment: ENVIRONMENT.NAME.PRODUCTION, state: [] },
  ])("runs cf through Vite+ on the resources of $environment and answers with what it prints", async ({ environment, state }) => {
    const vp = useVp('process.stdout.write("printed")')

    await expect(
      runCf({ command: ["r2", "objects", "list"], environment, options: ["--bucket-name", "media"], stdout: PROGRAMS.OUTPUT.CAPTURE }),
    ).resolves.toBe("printed")
    expect(vp.calls()).toStrictEqual([["exec", "cf", "r2", "objects", "list", "--bucket-name", "media", ...state]])
  })

  it("names the command, the environment and the sign-in step when cf fails", async () => {
    useVp("process.exit(1)")

    await expect(
      runCf({ command: ["d1", "raw", "id"], environment: ENVIRONMENT.NAME.PREVIEW, options: ["--batch", "[]"] }),
    ).rejects.toThrow("cf d1 raw id failed in preview. If it could not sign in, run cf auth login.")
  })
})
