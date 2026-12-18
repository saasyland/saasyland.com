import { SYSTEM_EXECUTABLE, runCommand, runProgram, systemExecutable } from "~/src/platform/executables"
import { LOCAL_SERVER, TEST_SERVER_PORTS, TEST_SERVER_PORT_LIST } from "~/src/platform/local-server"

export const ALL_PORTS_TAKEN = `Every browser test port from ${String(TEST_SERVER_PORTS.FIRST)} to ${String(TEST_SERVER_PORTS.LAST)} is in use: run browser tests once one is free, and never stop a server you did not start.`

const portMessage = (port: number): string =>
  `Free browser test port: ${String(port)}. Run browser tests with PLAYWRIGHT_BASE_URL=http://${LOCAL_SERVER.HOST}:${String(port)}.`

export const listenArguments = (port: number): string[] => ["-nP", `-iTCP:${String(port)}`, "-sTCP:LISTEN"]

export const freePortMessage = (isListening: (port: number) => boolean): string => {
  const [message = ALL_PORTS_TAKEN] = TEST_SERVER_PORT_LIST.filter((port) => !isListening(port)).map((port) => portMessage(port))

  return message
}

export const outputFreeTestPort = (): void => {
  const command = systemExecutable({ name: SYSTEM_EXECUTABLE.LSOF })

  console.log(freePortMessage((port) => runCommand({ args: listenArguments(port), capture: true, command }).stdout.length > 0))
}

await runProgram({ main: outputFreeTestPort, meta: import.meta })
