import { CHOICE, CHOICE_GROUP, EXTRA, NONE } from "@saasyland/stack"
import { CLI_NAME, TEMPLATE_SUPPORT } from "@saasyland/stack/cli"

import { FEATURE } from "~/src/modules/_core/constants/feature"
import { generationStatus } from "~/src/modules/_core/utils/feature"

const COMMAND = {
  ACTIVATE: "activate",
  DEACTIVATE: "deactivate",
  INIT: "init",
  STATUS: "status",
  WHOAMI: "whoami",
} as const

const NPM_DIST_TAG = {
  BETA: "beta",
  LATEST: "latest",
} as const

const PACKAGE_MANAGER = {
  BUN: { dev: "bun dev", exec: "bunx", id: "bun" },
  NPM: { dev: "npm run dev", exec: "npx", id: "npm" },
  PNPM: { dev: "pnpm dev", exec: "pnpm dlx", id: "pnpm" },
  YARN: { dev: "yarn dev", exec: "yarn dlx", id: "yarn" },
} as const

const RELEASE = {
  CHANNEL: NPM_DIST_TAG.BETA,
  EXEC: `${PACKAGE_MANAGER.NPM.exec} ${CLI_NAME}@${NPM_DIST_TAG.BETA}`,
  SPEC: `${CLI_NAME}@${NPM_DIST_TAG.BETA}`,
} as const

const SCAFFOLD = {
  DEV_URL: "http://localhost:3000",
  DIR: "my-app",
} as const

const LINE = {
  ACTIVATE: { command: `${RELEASE.EXEC} ${COMMAND.ACTIVATE}`, id: COMMAND.ACTIVATE },
  DEACTIVATE: { command: `${RELEASE.EXEC} ${COMMAND.DEACTIVATE}`, id: COMMAND.DEACTIVATE },
  INIT: { command: `${RELEASE.EXEC} ${COMMAND.INIT} ${SCAFFOLD.DIR}`, id: COMMAND.INIT },
  WHOAMI: { command: `${RELEASE.EXEC} ${COMMAND.WHOAMI}`, id: COMMAND.WHOAMI },
} as const

const UPCOMING_OPTION = {
  MONGODB: "mongodb",
} as const

export const CLI = {
  BILLING_GENERATION: generationStatus(TEMPLATE_SUPPORT.choices.billing.some((option) => option !== NONE)),
  COMMAND,
  CONTRACT_PACKAGE: "@saasyland/stack",
  DEFAULT_PACKAGE_MANAGER: PACKAGE_MANAGER.BUN,
  FLAG: {
    DRY_RUN: "--dry-run",
    JSON: "--json",
    YES: "--yes",
  },
  GENERATION_VALUES: {
    generation: FEATURE.STATUS.AVAILABLE,
    initCommand: LINE.INIT.command,
  },
  KEY_LINES: [LINE.ACTIVATE, LINE.INIT, LINE.WHOAMI, LINE.DEACTIVATE],
  LATER_GROUP: {
    DATABASES: "databases",
    FRAMEWORKS: "frameworks",
    HOSTING: "hosting",
    LIBRARIES: "libraries",
    OTHER: "other",
    RUNTIMES: "runtimes",
  },
  LINE,
  NEXT: [
    [[CHOICE.DATABASE, UPCOMING_OPTION.MONGODB]],
    [[CHOICE_GROUP.EXTRAS, EXTRA.COURSES]],
    [
      [CHOICE.EMAIL, NONE],
      [CHOICE.CONTENT, NONE],
    ],
  ],
  NPM_DIST_TAG,
  PACKAGE: CLI_NAME,
  PACKAGE_MANAGER,
  PACKAGE_MANAGERS: [PACKAGE_MANAGER.BUN, PACKAGE_MANAGER.NPM, PACKAGE_MANAGER.PNPM, PACKAGE_MANAGER.YARN],
  QUICK_START_STEP: {
    ACTIVATE: "activate",
    ANOTHER: "another",
    INIT: "init",
  },
  REFERENCE_LINES: [LINE.WHOAMI, LINE.DEACTIVATE],
  RELEASE,
  RESULT: {
    ACTIVATED: "activated",
    ALREADY_ACTIVATED: "alreadyActivated",
    DEACTIVATED: "deactivated",
    LICENSE_ACTIVE: "licenseActive",
    PLANNED: "planned",
  },
  SCAFFOLD,
  SETUP_LINES: [LINE.ACTIVATE, LINE.INIT],
  STATUS: { ERROR: "error", SUCCESS: "success" },
  TEMPLATE_SUPPORT,
  UPCOMING_OPTION,
} as const
