import { LOCAL_SERVER } from "~/src/modules/_core/constants/local-server"

export const AGENT_HOOKS = {
  ALL_TEST_PORTS_TAKEN: `Every browser test port from ${LOCAL_SERVER.TEST_PORTS.FIRST} to ${LOCAL_SERVER.TEST_PORTS.LAST} is in use: run browser tests once one is free, and never stop a server you did not start.`,
  FEEDBACK_EXIT_CODE: 2,
} as const
