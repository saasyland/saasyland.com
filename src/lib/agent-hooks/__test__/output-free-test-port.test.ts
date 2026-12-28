import { describe, expect, it, vi } from "vite-plus/test"

import { AGENT_HOOKS } from "~/src/modules/_core/constants/agent-hooks"
import { LOCAL_SERVER } from "~/src/modules/_core/constants/local-server"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"

import { freePortMessage, listenArguments, outputFreeTestPort } from "~/src/lib/agent-hooks/output-free-test-port"
import { systemExecutable } from "~/src/lib/programs/executables"
import { captureProgramOutput } from "~/src/lib/testing/lib/program-output"
import { createScriptedExecutable } from "~/src/lib/testing/lib/scripted-executable"

vi.mock(import("~/src/lib/programs/executables"), async (importOriginal) => {
  const actual = await importOriginal()

  return { ...actual, systemExecutable: vi.fn<typeof actual.systemExecutable>(actual.systemExecutable) }
})

const NOTHING_LISTENS = 1
const LISTENING_SERVER =
  "COMMAND PID USER FD TYPE DEVICE SIZE/OFF NODE NAME\nbun 4242 developer 12u IPv4 0 0t0 TCP 127.0.0.1:3020 (LISTEN)\n"

const freePort = (port: number): string =>
  `Free browser test port: ${port}. Run browser tests with PLAYWRIGHT_BASE_URL=http://${LOCAL_SERVER.ADDRESS.HOST}:${port}.`

describe(freePortMessage, () => {
  it("names the first browser test port that nothing listens on", () => {
    expect(freePortMessage((candidate) => candidate === LOCAL_SERVER.TEST_PORTS.FIRST)).toBe(freePort(LOCAL_SERVER.TEST_PORTS.FIRST + 1))
  })

  it("says so when every browser test port is in use", () => {
    expect(freePortMessage(() => true)).toBe(AGENT_HOOKS.ALL_TEST_PORTS_TAKEN)
  })
})

describe(outputFreeTestPort, () => {
  it("asks lsof which test ports a server listens on and prints the first free one", () => {
    const output = captureProgramOutput()
    const lsof = createScriptedExecutable({
      answers: [
        { args: listenArguments(LOCAL_SERVER.TEST_PORTS.FIRST), stdout: LISTENING_SERVER },
        { args: [], status: NOTHING_LISTENS },
      ],
      name: PROGRAMS.SYSTEM.LSOF,
    })

    vi.mocked(systemExecutable).mockReturnValue(lsof.path)
    outputFreeTestPort()

    expect(vi.mocked(systemExecutable)).toHaveBeenCalledWith({ name: PROGRAMS.SYSTEM.LSOF })
    expect(lsof.calls()).toStrictEqual(LOCAL_SERVER.TEST_PORT_LIST.map((port) => listenArguments(port)))
    expect(output.stdout()).toBe(`${freePort(LOCAL_SERVER.TEST_PORTS.FIRST + 1)}\n`)
  })
})
