import { AGENT_HOOKS } from "~/src/modules/_core/constants/agent-hooks"
import { LOCAL_SERVER } from "~/src/modules/_core/constants/local-server"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"

import { runCommand, runProgram, systemExecutable } from "~/src/lib/programs/executables"

const portMessage = (port: number): string =>
  `Free browser test port: ${port}. Run browser tests with PLAYWRIGHT_BASE_URL=http://${LOCAL_SERVER.ADDRESS.HOST}:${port}.`

export const listenArguments = (port: number): string[] => ["-nP", `-iTCP:${port}`, "-sTCP:LISTEN"]

export const freePortMessage = (isListening: (port: number) => boolean): string => {
  const [message = AGENT_HOOKS.ALL_TEST_PORTS_TAKEN] = LOCAL_SERVER.TEST_PORT_LIST.filter((port) => !isListening(port)).map((port) =>
    portMessage(port),
  )

  return message
}

export const outputFreeTestPort = (): void => {
  const command = systemExecutable({ name: PROGRAMS.SYSTEM.LSOF })

  console.log(freePortMessage((port) => Boolean(runCommand({ args: listenArguments(port), capture: true, command }).stdout)))
}

runProgram({ main: outputFreeTestPort, meta: import.meta })
