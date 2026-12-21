import { describe, expect, it, vi } from "vite-plus/test"

import { ALL_PORTS_TAKEN, freePortMessage, listenArguments, outputFreeTestPort } from "~/src/platform/agent-hooks/output-free-test-port"
import { SYSTEM_EXECUTABLE, systemExecutable } from "~/src/platform/executables"
import { LOCAL_SERVER, TEST_SERVER_PORTS, TEST_SERVER_PORT_LIST } from "~/src/platform/local-server"
import { captureProgramOutput } from "~/src/platform/testing/lib/program-output"
import { createScriptedExecutable } from "~/src/platform/testing/lib/scripted-executable"

vi.mock(import("~/src/platform/executables"), async (importOriginal) => {
  const actual = await importOriginal()

  return { ...actual, systemExecutable: vi.fn<typeof actual.systemExecutable>(actual.systemExecutable) }
})

const NOTHING_LISTENS = 1
const LISTENING_SERVER =
  "COMMAND PID USER FD TYPE DEVICE SIZE/OFF NODE NAME\nbun 4242 developer 12u IPv4 0 0t0 TCP 127.0.0.1:3020 (LISTEN)\n"

const freePort = (port: number): string =>
  `Free browser test port: ${String(port)}. Run browser tests with PLAYWRIGHT_BASE_URL=http://${LOCAL_SERVER.HOST}:${String(port)}.`

describe("freePortMessage", () => {
  it("names the first browser test port that nothing listens on", () => {
    expect(freePortMessage((candidate) => candidate === TEST_SERVER_PORTS.FIRST)).toBe(freePort(TEST_SERVER_PORTS.FIRST + 1))
  })

  it("says so when every browser test port is in use", () => {
    expect(freePortMessage(() => true)).toBe(ALL_PORTS_TAKEN)
  })
})

describe("outputFreeTestPort", () => {
  it("asks lsof which test ports a server listens on and prints the first free one", () => {
    const output = captureProgramOutput()
    const lsof = createScriptedExecutable({
      answers: [
        { args: listenArguments(TEST_SERVER_PORTS.FIRST), stdout: LISTENING_SERVER },
        { args: [], status: NOTHING_LISTENS },
      ],
      name: SYSTEM_EXECUTABLE.LSOF,
    })

    vi.mocked(systemExecutable).mockReturnValue(lsof.path)
    outputFreeTestPort()

    expect(vi.mocked(systemExecutable)).toHaveBeenCalledWith({ name: SYSTEM_EXECUTABLE.LSOF })
    expect(lsof.calls()).toStrictEqual(TEST_SERVER_PORT_LIST.map((port) => listenArguments(port)))
    expect(output.stdout()).toBe(`${freePort(TEST_SERVER_PORTS.FIRST + 1)}\n`)
  })
})
