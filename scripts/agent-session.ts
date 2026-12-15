import { spawnSync } from "node:child_process"

import { SYSTEM_EXECUTABLE, systemExecutable } from "~/src/lib/executables"

import { freePortMessage } from "~/scripts/agent-hooks"

const isListening = (port: number): boolean =>
  spawnSync(systemExecutable(SYSTEM_EXECUTABLE.LSOF), ["-nP", `-iTCP:${String(port)}`, "-sTCP:LISTEN"], { encoding: "utf8" }).stdout
    .length > 0

console.log(freePortMessage(isListening))
