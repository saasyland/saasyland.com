import * as zod from "zod"

const hook = zod.object({ command: zod.string(), timeout: zod.number().optional(), type: zod.literal("command") })

const hookGroup = zod.object({ hooks: zod.array(hook), matcher: zod.string().optional() })

const hookGroups = zod.array(hookGroup)

const permissionRules = zod.array(zod.string())

const agentSettings = zod.object({
  hooks: zod.object({ PostToolUse: hookGroups, SessionStart: hookGroups }),
  permissions: zod.object({ ask: permissionRules, deny: permissionRules }),
})

const expectSettings = zod.object({ requireAssertions: zod.boolean() })

const assertions = zod.object({ test: zod.object({ expect: expectSettings }) })

const optionNames = zod.record(zod.string(), zod.string())

const choiceNames = zod.object({ options: optionNames }).partial()

const splitBehavior = zod.custom<(params: { readonly routeId: string }) => string[][] | undefined>((value) => typeof value === "function")

const codeSplitting = zod.object({ codeSplittingOptions: zod.object({ splitBehavior }) })

const docsMeta = zod.object({ pages: zod.array(zod.string()) })

const sortTailwindcss = zod.object({ stylesheet: zod.string() })

const format = zod.object({ fmt: zod.object({ sortTailwindcss }) })

const importPath = zod.object({ specifier: zod.string() })

const templateField = zod.strictObject({
  attributes: zod.strictObject({
    description: zod.string().regex(/^[A-Z].+\.$/u),
    label: zod.string(),
    placeholder: zod.string().optional(),
    value: zod.string().optional(),
  }),
  id: zod.string().regex(/^[a-z-]+$/u),
  type: zod.enum(["input", "textarea"]),
  validations: zod.strictObject({ required: zod.literal(true) }),
})

const templateText = zod.strictObject({ value: zod.string().min(1) })

const templateIntro = zod.strictObject({ attributes: templateText, type: zod.literal("markdown") })

const issueForm = zod.strictObject({
  body: zod.array(zod.union([templateIntro, templateField])),
  description: zod.string().endsWith("."),
  labels: zod.array(zod.string()),
  name: zod.string(),
  title: zod.string().optional(),
  type: zod.string().optional(),
})

const lintPlugin = zod.union([zod.string(), zod.object({ name: zod.string(), specifier: zod.string() })])

const lintBlock = zod.object({ jsPlugins: zod.array(lintPlugin), rules: zod.record(zod.string(), zod.json()) })

const lint = zod.object({ lint: lintBlock })

const categories = zod.record(zod.string(), zod.string())

const lintCategories = zod.object({ lint: zod.object({ categories }) })

const lintProblem = zod.object({ code: zod.string(), filename: zod.string(), help: zod.string().default(""), message: zod.string() })

const lintReport = zod.object({ diagnostics: zod.array(lintProblem) })

const listedFile = zod.object({ file: zod.string() })

const listedPath = zod.object({ path: zod.string() })

const markdownLink = zod.object({ url: zod.url() })

const nameList = zod.array(zod.string())

const namedRun = zod.object({ "run-name": zod.string() })

const packageManifest = zod.object({
  dependencies: zod.record(zod.string(), zod.string()),
  devDependencies: zod.record(zod.string(), zod.string()),
  scripts: zod.record(zod.string(), zod.string()),
})

const reactDoctorException = zod.strictObject({ files: nameList, rules: nameList })

const reactDoctor = zod.strictObject({
  blocking: zod.string(),
  ignore: zod.strictObject({ overrides: reactDoctorException.array() }),
  noScore: zod.boolean(),
  rootDir: zod.literal("../../.."),
  rules: zod.strictObject({ "react-doctor/tanstack-start-get-mutation": zod.literal("off") }),
  supplyChain: zod.strictObject({ enabled: zod.boolean() }),
})

const severity = zod.union([zod.literal("error"), zod.tuple([zod.literal("error")], zod.json())])

const splitOptions = zod.tuple([zod.object({ router: codeSplitting })])

const stackNames = zod.record(zod.string(), choiceNames)

const tableEntry = zod.object({ entry: zod.string() })

const tableRow = zod.object({ files: zod.string(), folder: zod.string() })

const treeLine = zod.object({ indent: zod.string(), name: zod.string() })

const tsconfig = zod.object({
  compilerOptions: zod.record(zod.string(), zod.json()),
  exclude: zod.array(zod.string()).default([]),
  include: zod.array(zod.string()),
})

export const repositoryZodSchemas = {
  agentSettings,
  assertions,
  docsMeta,
  format,
  importPath,
  issueForm,
  lint,
  lintCategories,
  lintReport,
  listedFile,
  listedPath,
  markdownLink,
  namedRun,
  packageManifest,
  reactDoctor,
  severity,
  splitOptions,
  stackNames,
  tableEntry,
  tableRow,
  treeLine,
  tsconfig,
}
