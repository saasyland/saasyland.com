export const DEPLOY_SECRETS = {
  FILE_MODE: 0o600,
  PLACEHOLDER: {
    BRACKETS: [
      ["[", "]"],
      ["<", ">"],
      ["{{", "}}"],
    ],
    WORDS: ["changeme", "placeholder", "replaceme", "tbd", "todo", "update"],
  },
} as const
