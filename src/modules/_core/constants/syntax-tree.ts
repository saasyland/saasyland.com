export const SYNTAX_TREE = {
  BINDING_KIND: { IMPORT: "import", LOCAL: "local" },
  DEFAULT_EXPORT: "default",
  FUNCTIONS: new Set(["ArrowFunctionExpression", "FunctionDeclaration", "FunctionExpression"]),
  TEST_KIND: { CASE: "case", GROUP: "group", HOOK: "hook", STEP: "step" },
  TYPE_DECLARATIONS: new Set(["TSEnumDeclaration", "TSInterfaceDeclaration", "TSTypeAliasDeclaration"]),
} as const
