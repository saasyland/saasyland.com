const ADDRESS = {
  HOST: "127.0.0.1",
  NAME: "localhost",
  PORT: 3000,
} as const

const TEST_PORTS = {
  FIRST: 3020,
  LAST: 3029,
} as const

export const LOCAL_SERVER = {
  ADDRESS,
  DEV_ORIGIN: `http://${ADDRESS.NAME}:${ADDRESS.PORT}`,
  ORIGIN: `http://${ADDRESS.HOST}:${ADDRESS.PORT}`,
  STATE: {
    DEVELOPMENT: ".cloudflare/state",
    TEST: ".cloudflare/test-state",
  },
  STATE_VERSION: "v3",
  TEST_PORTS,
  TEST_PORT_LIST: Array.from({ length: TEST_PORTS.LAST - TEST_PORTS.FIRST + 1 }, (_, offset) => TEST_PORTS.FIRST + offset),
} as const
