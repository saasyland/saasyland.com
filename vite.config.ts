import { resolve } from "node:path"
import { type UserConfig, defineConfig, lazyPlugins, loadEnv } from "vite-plus"

import { shouldPrerender } from "./src/integrations/cloudflare-workers/workers.prerender.ts"
import { fumadocsVitePlugins } from "./src/integrations/fumadocs/fumadocs.vite.ts"
import { SONARQUBE } from "./src/integrations/sonarqube/sonarqube.constants.ts"
import { tailwindcssVitePlugins } from "./src/integrations/tailwindcss/tailwindcss.vite.ts"
import { i18nVitePlugins } from "./src/integrations/use-intl/i18n.vite.ts"
import { isWorkspaceRoute } from "./src/lib/account/workspace-routes.ts"
import { entryChunkOf } from "./src/lib/build/entry-chunk.vite.ts"
import { ENVIRONMENT } from "./src/modules/_core/constants/environment.ts"
import { HTTP } from "./src/modules/_core/constants/http.ts"
import { LOCAL_SERVER } from "./src/modules/_core/constants/local-server.ts"
import { STATIC_FILES } from "./src/modules/_core/constants/static-files.ts"

const projectRoot = import.meta.dirname

export const VITE_PLUGINS = [
  {
    load: async (mode: string) => {
      const { cloudflare } = await import("@cloudflare/vite-plugin")

      return [
        cloudflare({
          inspectorPort: false,
          persistState: mode === ENVIRONMENT.NAME.TEST ? { path: LOCAL_SERVER.STATE.TEST } : true,
          remoteBindings: false,
        }),
      ]
    },

    vitest: false,
  },
  { load: fumadocsVitePlugins, vitest: false },
  {
    load: async () => {
      const { contentIndexes } = await import("./src/integrations/fumadocs/fumadocs.indexes.vite.ts")

      return [contentIndexes()]
    },

    vitest: true,
  },
  {
    load: async () => {
      const { changelogPages } = await import("./src/integrations/fumadocs/fumadocs.changelog.vite.ts")

      return [changelogPages()]
    },

    vitest: false,
  },
  {
    load: async () => {
      const { devWarmup } = await import("./src/lib/build/dev-warmup.vite.ts")

      return [devWarmup()]
    },

    vitest: false,
  },
  {
    load: async () => {
      const { devSiteIcons } = await import("./src/lib/build/dev-site-icons.vite.ts")

      return [devSiteIcons()]
    },

    vitest: false,
  },
  { load: tailwindcssVitePlugins, vitest: false },
  {
    load: async () => {
      const { tanstackStart } = await import("@tanstack/react-start/plugin/vite")

      return [
        tanstackStart({
          importProtection: { client: { specifiers: [/^drizzle-orm(?:\/|$)/u] } },
          prerender: { autoStaticPathsDiscovery: true, crawlLinks: true, enabled: true, filter: shouldPrerender },
          router: {
            codeSplittingOptions: {
              splitBehavior: ({ routeId }) => {
                if (isWorkspaceRoute(routeId)) {
                  return [["loader", "component", "pendingComponent"], ["errorComponent"], ["notFoundComponent"]]
                }

                return [["component", "pendingComponent"], ["loader"], ["errorComponent"], ["notFoundComponent"]]
              },
            },
            routeFileIgnorePattern: "__test__",
            routeTreeFileHeader: [],
          },
        }),
      ]
    },

    vitest: false,
  },
  {
    load: async () => {
      const react = await import("@vitejs/plugin-react")

      return [react.default()]
    },

    vitest: true,
  },
  { load: i18nVitePlugins, vitest: true },
  {
    load: async () => {
      const { deployedWorker } = await import("./src/lib/build/deployed-worker.vite.ts")

      return [deployedWorker()]
    },

    vitest: false,
  },
]

const ignorePatterns = [
  "**/*.d.ts",
  "**/*.tsbuildinfo",
  ".agents",
  "remotion",
  ".claude",
  ".cloudflare",
  ".source",
  ".tanstack",
  ".vscode",
  "blob-report",
  "coverage",
  "node_modules",
  "playwright-report",
  "playwright/.cache",
  "src/integrations/**/*.d.json.ts",
  "src/integrations/**/migrations/**",
  "src/routeTree.gen.ts",
  "test-results",
]

const fmt = {
  endOfLine: "lf",
  ignorePatterns,
  printWidth: 140,
  semi: false,
  sortImports: {
    customGroups: [
      { elementNamePattern: ["@tanstack/react-start/server-only"], groupName: "server-only" },
      { elementNamePattern: ["cloudflare:workers"], groupName: "cloudflare" },
      { elementNamePattern: ["~/src/presentation/components/shadcn/**"], groupName: "components-shadcn" },
      { elementNamePattern: ["~/src/presentation/components/custom/**"], groupName: "components-custom" },
      { elementNamePattern: ["~/src/presentation/components/**"], groupName: "components-other" },
      { elementNamePattern: ["~/src/presentation/branding/**"], groupName: "branding" },
      { elementNamePattern: ["~/src/hooks/**"], groupName: "hooks" },
      { elementNamePattern: ["~/src/integrations/**"], groupName: "integrations" },
      { elementNamePattern: ["~/src/lib/**"], groupName: "lib" },
      { elementNamePattern: ["~/src/modules/**"], groupName: "modules" },
      { elementNamePattern: ["~/src/providers/**"], groupName: "providers" },
      { elementNamePattern: ["react", "react/**", "react-dom", "react-dom/**"], groupName: "react" },
      { elementNamePattern: ["~/src/routes/**"], groupName: "routes" },
      { elementNamePattern: ["~/src/presentation/styles/**"], groupName: "styles" },
    ],
    groups: [
      "server-only",
      "cloudflare",
      "react",
      ["builtin", "external"],
      "providers",
      "integrations",
      "modules",
      "routes",
      "hooks",
      "lib",
      "branding",
      "components-shadcn",
      "components-custom",
      "components-other",
      "styles",
      ["internal", "parent", "sibling", "index"],
      "unknown",
    ],
    sortSideEffects: true,
  },
  sortPackageJson: { sortScripts: true },
  sortTailwindcss: {
    attributes: ["className", "classList"],
    functions: ["clsx", "cn", "cva", "tw"],
    stylesheet: "./src/presentation/styles/globals.css",
  },
  tabWidth: 2,
} satisfies UserConfig["fmt"]

const FORMAT_MESSAGE =
  "Format it with useFormat() and a named format of I18N.FORMATS, so every page writes a value the same way in each language."

const RESTRICTED_IMPORTS = {
  EFFECT: {
    importNames: ["useEffect", "useInsertionEffect", "useLayoutEffect"],
    message: "Keep an effect in a src/hooks/use-*.ts hook named after the external system it keeps in sync, and call that hook here.",
    name: "react",
  },
  FORMATTER: { importNames: ["createFormatter"], message: FORMAT_MESSAGE, name: "use-intl" },
  FORMATTER_HOOK: { importNames: ["useFormatter"], message: FORMAT_MESSAGE, name: "use-intl/react" },
  FORWARD_REF: {
    importNames: ["forwardRef"],
    message: "React 19 passes ref to a component as a prop, so take ref from the props instead of wrapping the component in forwardRef.",
    name: "react",
  },
}

const anyOf = (...selectors: readonly string[]) => `:matches(${selectors.join(", ")})`
const inText = (pattern: string) => anyOf(`Literal[value=/${pattern}/]`, `TemplateElement[value.raw=/${pattern}/]`)
const inClasses = (utility: string) => inText(String.raw`(?:^|[\s:])!?${utility}`)

const BARE_ROUNDED = inClasses(String.raw`rounded!?(?=\s|$)`)
const FORMAT_CALL = "CallExpression:matches([callee.object.name=/^format/], [callee.object.callee.name='formatterFor'])"
const FUNCTION = anyOf("ArrowFunctionExpression", "FunctionExpression")
const HAND_WRITTEN_FORMAT = anyOf("Literal", "ObjectExpression:not(:has(> SpreadElement))")
const LEAVING = "BlockStatement:has(> :matches(ReturnStatement, ThrowStatement):last-child)"
const GUARD = `IfStatement[alternate=null]:has(> ${LEAVING})`
const NEGATED = anyOf("UnaryExpression[operator='!']", "BinaryExpression[operator='!=='][right.value!=0]")
const REVERSIBLE = anyOf(NEGATED, "BinaryExpression[operator='==='][right.value=0]", "LogicalExpression[operator!='??']")
const NEGATIVE_TEST = anyOf(NEGATED, `LogicalExpression[operator!='??']:has(${NEGATED}):not(:has(LogicalExpression > :not(${REVERSIBLE})))`)

const RESTRICTED_SYNTAX = {
  CATCH: {
    message: "Call it through attempt or attemptAsync of src/lib/errors/result.ts, which return the failure.",
    selector: "CallExpression[callee.property.name='catch']",
  },
  FORMAT: {
    message: FORMAT_MESSAGE,
    selector: anyOf(
      `${FORMAT_CALL}[callee.property.name=/^(dateTime|list|number)$/] > ${HAND_WRITTEN_FORMAT}:nth-child(2)`,
      `${FORMAT_CALL}[callee.property.name=/^(currency|date)$/] > ObjectExpression > Property[key.name='format'] > ${HAND_WRITTEN_FORMAT}`,
    ),
  },
  HTTP_METHOD: {
    message: "Take the method from HTTP.METHOD of src/modules/_core/constants/http.ts.",
    selector: `:matches(BinaryExpression, Property[key.name='method']) > Literal[value=/^(${Object.values(HTTP.METHOD).join("|")})$/]`,
  },
  INERT: {
    message: "Use aria-hidden and take the part out of the tab order: inert makes the browser restyle the whole page.",
    selector: anyOf(
      "JSXAttribute[name.name='inert']",
      "AssignmentExpression > MemberExpression[property.name='inert']",
      "CallExpression[callee.property.name=/^(set|toggle)Attribute$/] > Literal[value='inert']",
    ),
  },
  LITERAL_KEY: {
    message: "Keep the key in QUERY_KEYS or MUTATION_KEYS of a constants object, so a read and its invalidation share it.",
    selector: "Property[key.name=/^(mutation|query)Key$/] > ArrayExpression > Literal",
  },
  MESSAGE_KEY: {
    message: 'Write each key out, x ? t("a") : t("b"), so a search and the editor find the text.',
    selector:
      ":matches(CallExpression[callee.name=/^t([A-Z]|$)/], CallExpression[callee.object.name=/^t([A-Z]|$)/]) > :matches(ConditionalExpression, TemplateLiteral:has(> ConditionalExpression)):first-child",
  },
  NAMED_ARGUMENTS: {
    message: "Take one object from two parameters up, so a call names each value and cannot swap two of them.",
    selector: `${anyOf(
      "FunctionDeclaration",
      `VariableDeclarator[id.typeAnnotation=null] > ${FUNCTION}`,
      `VariableDeclarator[id.typeAnnotation=null] > ObjectExpression > Property > ${FUNCTION}`,
      `VariableDeclarator[id.typeAnnotation=null] > TSAsExpression > ObjectExpression > Property > ${FUNCTION}`,
      `:matches(ClassDeclaration, ClassExpression)[superClass=null]:not([implements.length>0]) > ClassBody > MethodDefinition[kind='method'] > ${FUNCTION}`,
    )}[params.length>1]:not([returnType.typeAnnotation.type='TSTypePredicate'])`,
  },
  OFF_SCALE: {
    message: "Use a step of the type scale or the radius scale in src/presentation/styles/globals.css.",
    selector: anyOf(
      inClasses(String.raw`rounded(?=-)(?!(?:-(?:[se]{2}|[tb][lr]|[setrbl]))?-(?:full|lg|md|none|sm|\[inherit\])!?(?:\s|$))`),
      inClasses(String.raw`text-(?:2?xs!?(?=\s|$)|\[(?:length:|[.\d]|calc|clamp|max|min)|\(length:)`),
      inClasses(String.raw`\[(?:border(?:-[a-z]+)*-radius:|font-size:|--[\w-]*radius:(?!var\(--radius(?:-(?:sm|md|lg))?\)\]))`),
      `:matches(JSXAttribute[name.name='className'], CallExpression[callee.name=/^(cn|cva)$/], VariableDeclarator[id.name=/CLASS/]) ${BARE_ROUNDED}`,
    ),
  },
  POSITIVE_FIRST: {
    message: "Ask for what the function needs, do its work in that block, and put the fallback after it.",
    selector: `${anyOf(
      `:matches(:function > BlockStatement, ${LEAVING}) > ${GUARD}:matches(:nth-last-child(2), :not(:last-child):not(!IfStatement:has(> ${NEGATIVE_TEST}) ~ ${GUARD}))`,
      ":function > BlockStatement > IfStatement[alternate=null]:last-child:not(:has(> BlockStatement:has(> ReturnStatement)))",
    )} > ${NEGATIVE_TEST}`,
  },
  QUERY_NAME: {
    message: "Name a query after what it holds, currentSessionQuery or usersPageQuery: get, list and search name server functions.",
    selector: "VariableDeclarator[id.name=/^(get|list|search)[A-Z].*Query$/]",
  },
  STARTING_STYLE: {
    message: "Give the same element the value the movement ends on, such as translate-y-0: WebKit starts no transition without it.",
    selector: inText(String.raw`starting:-?(translate|scale|rotate)-(?<!(?:^|\s)-?\1-.*)(?!.*\s-?\1-)`),
  },
  SWITCH: {
    message: "Look the value up in an object typed as a Record of every case, or return early.",
    selector: "SwitchStatement",
  },
  TRANSITION_TRANSFORM: {
    message: "Name the property the utility sets, translate, scale or rotate: a transition of transform does not animate it.",
    selector: inText(String.raw`^(?!.*(?:^|\s)transform-).*transition-\[[^\]]*transform`),
  },
  TRY: {
    message: "Call it through attempt or attemptAsync of src/lib/errors/result.ts, which return the failure.",
    selector: "TryStatement",
  },
  UNDEFINED: {
    message: "Ask for what is there, and let a value that is absent stay absent.",
    selector:
      ":matches(BinaryExpression, ConditionalExpression, LogicalExpression, ReturnStatement) > :matches(Identifier[name='undefined'], Literal[value='undefined']), BinaryExpression[operator=/^[!=]==?$/] > Literal[value='']",
  },
  UNREAD_RESULT: {
    message: "Read the Result: its failure is lost here. Write void before the call when nothing depends on it.",
    selector: ":matches(ExpressionStatement, ExpressionStatement > AwaitExpression) > CallExpression[callee.name=/^attempt/]",
  },
  ZOD_SCHEMA: {
    message: "Keep the schema in the module's .zod.ts file. Only a route's validateSearch is written in place, with import * as zod.",
    selector: anyOf(
      `${anyOf(
        "CallExpression:matches([callee.object.name='zod'], [callee.object.object.name='zod'])",
        "CallExpression[callee.property.name=/^(extend|omit|pick|safeExtend)$/]:matches([callee.object.name=/Schemas?$/], [callee.object.object.name=/Schemas?$/])",
      )}:not([callee.property.name=/Error$|^config$/]):not(Property[key.name='validateSearch'] CallExpression)`,
      "ImportDeclaration[source.value='zod'] > :matches(ImportSpecifier, ImportDefaultSpecifier, ImportNamespaceSpecifier:not([local.name='zod']))",
    ),
  },
}

const restrictedSyntax = (...allowed: (keyof typeof RESTRICTED_SYNTAX)[]) => {
  const exceptions = new Set<string>(allowed)
  const restrictions = Object.entries(RESTRICTED_SYNTAX).filter(([name]) => !exceptions.has(name))

  return ["error", ...restrictions.map(([, restriction]) => restriction)] satisfies ["error", ...object[]]
}

const TEST_FILES = ["src/**/*.test.{ts,tsx}", "src/**/__test__/**", "src/lib/testing/**"]

const COMMAND_FILES = ["scripts/**", "src/lib/{agent-hooks,build,checks,ci,git-hooks}/**"]

const NODE_FILES = [
  ...COMMAND_FILES,
  ...TEST_FILES,
  "*.config.ts",
  "e2e/**",
  "src/**/*.{config,vite}.ts",
  "src/integrations/{drizzle-orm/drizzle.migrations,fumadocs/fumadocs.changelog,fumadocs/fumadocs.indexes,tailwindcss/tailwindcss.compile,takumi/takumi.fonts}.ts",
  "src/lib/{dependencies,deploy,features,local,programs,readme,translations}/**",
  "src/modules/video/video.pipeline.ts",
]

const RELATIVE_IMPORT_FILES = [
  "src/**/*.vite.ts",
  "src/integrations/{cloudflare-analytics-engine/analytics-engine.constants,fumadocs/fumadocs.changelog,fumadocs/fumadocs.changelog-page,fumadocs/fumadocs.constants,fumadocs/fumadocs.zod,github/github.constants,sonarqube/sonarqube.constants,use-intl/i18n.constants}.ts",
  "src/integrations/cloudflare-workers/workers.{constants,prerender}.ts",
  "src/lib/{account/workspace-routes,build/changelog,programs/executables}.ts",
  "src/modules/_core/constants/environment.ts",
]

const lint = {
  categories: {
    correctness: "error",
    nursery: "error",
    pedantic: "error",
    perf: "error",
    restriction: "error",
    style: "error",
    suspicious: "error",
  },
  env: { browser: true, node: true, worker: true },
  globals: { HTMLRewriter: "readonly" },
  ignorePatterns,
  jsPlugins: [
    "@tanstack/eslint-plugin-query",
    "@tanstack/eslint-plugin-router",
    "eslint-plugin-playwright",
    "eslint-plugin-sonarjs",
    { name: "eslint-js", specifier: "oxlint-plugin-eslint" },
  ],
  options: {
    respectEslintDisableDirectives: false,
    typeAware: true,
    typeCheck: true,
  },
  overrides: [
    {
      files: TEST_FILES,
      plugins: ["vitest"],
      rules: {
        "eslint-js/no-restricted-syntax": restrictedSyntax("LITERAL_KEY"),
        "new-cap": ["error", { capIsNewExceptions: [HTTP.METHOD.GET, HTTP.METHOD.POST] }],
        "no-restricted-imports": ["error", { paths: [RESTRICTED_IMPORTS.FORWARD_REF] }],
        "react/jsx-no-literals": "off",
        "vitest/consistent-test-it": ["error", { fn: "it", withinDescribe: "it" }],
        "vitest/expect-expect": ["error", { assertFunctionNames: ["expect", "expect*", "assert", "assertType"] }],
        "vitest/max-expects": ["error", { max: 15 }],
        "vitest/no-hooks": "off",
        "vitest/no-importing-vitest-globals": "off",
        "vitest/prefer-called-times": "off",
        "vitest/prefer-expect-assertions": "off",
        "vitest/prefer-lowercase-title": ["error", { ignore: ["describe"] }],
        "vitest/prefer-to-be-falsy": "off",
        "vitest/prefer-to-be-truthy": "off",
        "vitest/require-test-timeout": "off",
        "vitest/require-top-level-describe": "off",
        "vitest/valid-expect": ["error", { maxArgs: 2 }],
        "vitest/valid-title": ["error", { allowArguments: true, ignoreTypeOfDescribeName: true }],
      },
    },
    {
      files: [...TEST_FILES, "e2e/**"],
      rules: {
        "no-magic-numbers": "off",
        "unicorn/no-null": "off",
      },
    },
    {
      files: [...TEST_FILES, "e2e/**", "src/lib/time/timezone.ts"],
      rules: {
        "no-restricted-properties": "off",
      },
    },
    {
      files: ["e2e/**"],
      rules: {
        "no-await-in-loop": "off",
        "no-empty-pattern": ["error", { allowObjectPatternsAsParameters: true }],
        "playwright/expect-expect": ["error", { assertFunctionPatterns: ["^expect"] }],
        "playwright/missing-playwright-await": "error",
        "playwright/no-conditional-expect": "error",
        "playwright/no-conditional-in-test": "error",
        "playwright/no-networkidle": "error",
        "playwright/no-skipped-test": ["error", { disallowFixme: true }],
        "playwright/no-slowed-test": "error",
        "playwright/no-standalone-expect": "error",
        "playwright/no-unnecessary-assertions": "error",
        "playwright/no-unused-locators": "error",
        "playwright/no-useless-not": "error",
        "playwright/no-wait-for-timeout": "error",
        "playwright/prefer-strict-equal": "error",
        "playwright/prefer-to-contain": "error",
        "playwright/prefer-to-have-count": "error",
        "playwright/prefer-to-have-length": "error",
        "playwright/prefer-web-first-assertions": "error",
        "playwright/valid-expect": "error",
        "playwright/valid-expect-in-promise": "error",
        "unicorn/consistent-function-scoping": "off",
        "unicorn/prefer-dom-node-text-content": "off",
        "unicorn/prefer-number-coercion": "off",
      },
    },
    {
      files: NODE_FILES,
      rules: {
        "import/no-nodejs-modules": "off",
        "node/no-sync": "off",
      },
    },
    {
      files: [...TEST_FILES, "scripts/**", "src/lib/{build,checks,ci}/**"],
      rules: {
        "node/no-top-level-await": "off",
      },
    },
    {
      files: ["e2e/playwright.config.ts", "src/lib/testing/{lib/git-repository,mocks/cloudflare}.ts", "vite.config.ts"],
      rules: {
        "node/no-process-env": "off",
      },
    },
    {
      files: [...COMMAND_FILES, "e2e/deployed/journey.spec.ts", "e2e/fixtures/test.ts", "src/lib/testing/worker.ts"],
      rules: {
        "no-console": "off",
      },
    },
    {
      files: ["**/*.config.ts", "e2e/global-setup.ts", "src/lib/testing/worker.ts", "src/server.ts"],
      rules: {
        "import/no-default-export": "off",
      },
    },
    {
      files: RELATIVE_IMPORT_FILES,
      rules: {
        "import/no-relative-parent-imports": "off",
      },
    },
    {
      excludeFiles: TEST_FILES,
      files: ["src/hooks/**", "src/presentation/components/**"],
      rules: {
        "typescript/consistent-return": "off",
      },
    },
    {
      files: ["src/hooks/**"],
      rules: {
        "no-restricted-imports": [
          "error",
          { paths: [RESTRICTED_IMPORTS.FORMATTER, RESTRICTED_IMPORTS.FORMATTER_HOOK, RESTRICTED_IMPORTS.FORWARD_REF] },
        ],
      },
    },
    {
      files: ["src/hooks/intl/use-format.ts", "src/integrations/use-intl/i18n.format.ts"],
      rules: {
        "no-restricted-imports": ["error", { paths: [RESTRICTED_IMPORTS.EFFECT, RESTRICTED_IMPORTS.FORWARD_REF] }],
      },
    },
    {
      files: ["src/presentation/components/custom/settings/__test__/fixtures.tsx", "src/routes/*.tsx"],
      rules: {
        "sort-keys": "off",
      },
    },
    {
      files: ["src/presentation/components/shadcn/*.tsx"],
      rules: {
        "react/no-multi-comp": "off",
        "react/only-export-components": "off",
      },
    },
    {
      files: ["**/*.zod.ts", "src/modules/_core/zod/**"],
      rules: {
        "eslint-js/no-restricted-syntax": restrictedSyntax("CATCH", "ZOD_SCHEMA"),
      },
    },
    {
      files: ["src/lib/errors/result.ts"],
      rules: {
        "eslint-js/no-restricted-syntax": restrictedSyntax("TRY"),
      },
    },
    {
      files: [
        "src/integrations/tailwindcss/__test__/tailwindcss.utils.test.ts",
        "src/presentation/components/custom/social-cards/{page-card,site-card,social-card-frame}.tsx",
      ],
      rules: {
        "eslint-js/no-restricted-syntax": restrictedSyntax("OFF_SCALE"),
      },
    },
    {
      files: ["src/modules/_core/zod/search-params.ts"],
      rules: {
        "promise/prefer-await-to-then": "off",
      },
    },
    {
      files: ["src/presentation/components/custom/data-grid/data-grid-pending.tsx", "src/presentation/components/shadcn/progress.tsx"],
      rules: {
        "react/forbid-dom-props": "off",
      },
    },
    {
      files: ["src/lib/browser/write-cookie.ts"],
      rules: {
        "unicorn/no-document-cookie": "off",
      },
    },
    {
      files: ["src/modules/license/license.api.ts"],
      rules: {
        "import/no-nodejs-modules": "off",
      },
    },
    {
      files: ["src/presentation/components/custom/document/structured-data.tsx"],
      rules: {
        "react/no-danger": "off",
      },
    },
  ],
  plugins: ["unicorn", "typescript", "oxc", "react", "jsx-a11y", "import", "promise", "node"],
  rules: {
    ...Object.fromEntries(SONARQUBE.RULES.map((rule) => [`${SONARQUBE.PLUGIN}/${rule}`, "error"])),
    "@tanstack/query/exhaustive-deps": "error",
    "@tanstack/query/infinite-query-property-order": "error",
    "@tanstack/query/mutation-property-order": "error",
    "@tanstack/query/no-rest-destructuring": "error",
    "@tanstack/query/no-unstable-deps": "error",
    "@tanstack/query/no-void-query-fn": "error",
    "@tanstack/query/prefer-query-options": "error",
    "@tanstack/query/stable-query-client": "error",
    "@tanstack/router/create-route-property-order": "error",
    "@tanstack/router/no-unselected-router-state": "error",
    "@tanstack/router/prefer-structural-sharing": "error",
    "@tanstack/router/route-param-names": "error",
    "eslint-js/multiline-ternary": ["error", "never"],
    "eslint-js/no-restricted-syntax": restrictedSyntax(),
    "eslint-js/padding-line-between-statements": [
      "error",
      { blankLine: "always", next: "return", prev: "*" },
      { blankLine: "always", next: "*", prev: ["do", "for", "if", "while"] },
    ],
    "id-length": ["error", { exceptions: ["_", "m", "t"], properties: "never" }],
    "import/consistent-type-specifier-style": ["error", "prefer-top-level-if-only-type-imports"],
    "import/exports-last": "off",
    "import/group-exports": "off",
    "import/max-dependencies": ["error", { ignoreTypeImports: true, max: 50 }],
    "import/no-named-export": "off",
    "import/no-namespace": [
      "error",
      {
        ignore: [
          "zod",
          "motion/react-m",
          "~/src/integrations/drizzle-orm/drizzle.schemas",
          "@testing-library/jest-dom/matchers",
          "@saasyland/stack",
          "@saasyland/stack/api",
          "@saasyland/stack/cli",
          "./fumadocs.indexes.ts",
        ],
      },
    ],
    "import/no-unassigned-import": [
      "error",
      { allow: ["@tanstack/react-start/server-only", "**/*.css", "~/src/client", "~/src/integrations/zod/zod.config"] },
    ],
    "import/prefer-default-export": "off",
    "jsx-a11y/control-has-associated-label": ["error", { depth: 3, ignoreElements: ["input", "td"] }],
    "jsx-a11y/no-autofocus": ["error", { ignoreNonDOM: true }],
    "max-lines": ["error", { max: 800 }],
    "max-lines-per-function": ["error", { max: 150 }],
    "max-statements": ["error", { max: 20 }],
    "no-magic-numbers": ["error", { ignore: [0, 1] }],
    "no-restricted-imports": ["error", { paths: Object.values(RESTRICTED_IMPORTS) }],
    "no-restricted-properties": [
      "error",
      ...["DateTimeFormat", "ListFormat", "NumberFormat", "RelativeTimeFormat"].map((property) => ({
        message: FORMAT_MESSAGE,
        object: "Intl",
        property,
      })),
      ...["toLocaleDateString", "toLocaleString", "toLocaleTimeString"].map((property) => ({ message: FORMAT_MESSAGE, property })),
    ],
    "no-ternary": "off",
    "no-undefined": "off",
    "no-underscore-dangle": ["error", { allow: ["_splat", "__executeServer"] }],
    "no-use-before-define": ["error", { variables: false }],
    "no-void": ["error", { allowAsStatement: true }],
    "node/no-sync": ["error", { ignores: ["flushSync"] }],
    "one-var": ["error", "never"],
    "oxc/no-async-await": "off",
    "oxc/no-optional-chaining": "off",
    "oxc/no-rest-spread-properties": "off",
    "react/forbid-component-props": ["error", { forbid: [{ allowedFor: ["Table", "TableCell", "TableHead"], propName: "style" }] }],
    "react/forbid-dom-props": ["error", { forbid: ["style"] }],
    "react/function-component-definition": ["error", { namedComponents: "arrow-function", unnamedComponents: "arrow-function" }],
    "react/jsx-filename-extension": ["error", { extensions: [".tsx"] }],
    "react/jsx-max-depth": ["error", { max: 6 }],
    "react/jsx-no-literals": ["error", { allowedStrings: ["$", "(", ")", "/", "×", "·", "←", "→", "✓"] }],
    "react/jsx-props-no-spreading": "off",
    "react/only-export-components": [
      "error",
      { customHOCs: ["createFileRoute", "createLink", "createRootRouteWithContext", "lazyRouteComponent"] },
    ],
    "react/react-in-jsx-scope": "off",
    "require-await": "off",
    "sort-imports": ["error", { ignoreDeclarationSort: true }],
    "typescript/ban-ts-comment": ["error", { "ts-expect-error": true, "ts-ignore": true, "ts-nocheck": true }],
    "typescript/consistent-type-assertions": ["error", { assertionStyle: "never" }],
    "typescript/explicit-function-return-type": "off",
    "typescript/explicit-module-boundary-types": "off",
    "typescript/no-explicit-any": "error",
    // Upstream: https://github.com/oxc-project/oxc/issues/19541
    "typescript/no-invalid-void-type": "off",
    "typescript/no-unnecessary-boolean-literal-compare": ["error", { allowComparingNullableBooleansToTrue: false }],
    "typescript/only-throw-error": [
      "error",
      {
        allow: [
          { from: "package", name: "NotFoundError", package: "@tanstack/router-core" },
          { from: "package", name: "Redirect", package: "@tanstack/router-core" },
        ],
      },
    ],
    "typescript/prefer-readonly-parameter-types": "off",
    "typescript/promise-function-async": "off",
    "typescript/require-array-sort-compare": ["error", { ignoreStringArrays: false }],
    "typescript/strict-boolean-expressions": [
      "error",
      { allowNullableBoolean: true, allowNullableString: true, allowNumber: false, allowString: false },
    ],
    "unicorn/import-style": ["error", { styles: { "node:path": { named: true } } }],
    "unicorn/no-null": ["error", { checkStrictEquality: true }],
    "unicorn/no-useless-undefined": ["error", { checkArguments: false }],
  },
} satisfies UserConfig["lint"]

export default defineConfig(({ mode }) => ({
  build: { assetsDir: STATIC_FILES.DIRECTORY.BUILD, modulePreload: false },
  environments: {
    client: {
      build: {
        rolldownOptions: {
          output: {
            codeSplitting: {
              groups: [
                { name: "zod", test: /[\\/]src[\\/]integrations[\\/]zod[\\/]zod\.config\.ts$/u },
                { includeDependenciesRecursively: false, name: entryChunkOf },
              ],
            },
          },
        },
      },
    },
    ssr: {
      build: {
        rolldownOptions: {
          output: {
            codeSplitting: { groups: mode === ENVIRONMENT.NAME.TEST ? [{ name: "application", test: /[\\/]src[\\/]server\.ts$/u }] : [] },
          },
        },
        sourcemap: false,
      },
    },
  },
  fmt,
  lint,
  plugins: lazyPlugins(() => VITE_PLUGINS.filter(({ vitest }) => vitest || process.env["VITEST"] !== "true").map(({ load }) => load(mode))),
  preview: { host: LOCAL_SERVER.ADDRESS.HOST, port: LOCAL_SERVER.ADDRESS.PORT },
  resolve: { tsconfigPaths: true },
  server: { port: LOCAL_SERVER.ADDRESS.PORT, strictPort: true, watch: { ignored: ["**/coverage/**"] } },
  staged: { "*": "vp check --fix" },
  test: {
    alias: [
      { find: "cloudflare:workers", replacement: resolve(projectRoot, "src/lib/testing/mocks/cloudflare.ts") },
      { find: "virtual:changelog-pages", replacement: resolve(projectRoot, "src/lib/testing/mocks/changelog-pages.ts") },
      {
        find: /^~\/src\/integrations\/fumadocs\/fumadocs\.collections$/u,
        replacement: resolve(projectRoot, "src/lib/testing/mocks/fumadocs-collections.ts"),
      },
      {
        find: /^@wrksz\/themes(?:\/client(?:\/extended-provider)?)?$/u,
        replacement: resolve(projectRoot, "src/lib/testing/mocks/wrksz-themes.ts"),
      },
    ],
    clearMocks: true,
    coverage: {
      exclude: [
        "**/*.{test,spec}.{ts,tsx}",
        "**/__test__/**",
        "**/*.d.ts",
        "src/routeTree.gen.ts",
        "src/integrations/fumadocs/fumadocs.collections.ts",
        "src/presentation/components/shadcn/**",
        "src/integrations/use-intl/*.d.json.ts",
        "src/lib/testing/**",
      ],
      include: ["src/**/*.{ts,tsx}"],
      reporter: ["text", "html", "json-summary"],
      reportsDirectory: "./coverage",
      thresholds: {
        branches: 100,
        functions: 100,
        lines: 100,
        statements: 100,
      },
    },
    env: loadEnv("test", projectRoot, ""),
    expect: { requireAssertions: true },
    globals: true,
    pool: "threads",
    projects: [
      {
        extends: true,
        test: {
          exclude: ["src/**/*.component.test.{ts,tsx}", "src/**/*.integration.test.{ts,tsx}"],
          include: ["src/**/*.{test,spec}.{ts,tsx}", "src/**/__test__/**/*.{test,spec}.{ts,tsx}"],
          name: "node",
        },
      },
      {
        extends: true,
        test: {
          hookTimeout: 20_000,
          include: ["src/**/*.integration.test.{ts,tsx}"],
          name: "integration",
          testTimeout: 20_000,
        },
      },
      {
        extends: true,
        test: {
          environment: "jsdom",
          include: ["src/**/*.component.test.{ts,tsx}"],
          name: "component",
        },
      },
    ],
    restoreMocks: true,
    server: {
      deps: {
        inline: ["better-auth", "use-intl"],
      },
    },
    setupFiles: ["src/lib/testing/setup.ts"],
    unstubEnvs: true,
    unstubGlobals: true,
  },
}))
