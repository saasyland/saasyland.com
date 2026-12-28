import { idsFromTables, noRenamingAlias, noSingleUseType, zodInZodFiles } from "~/src/lib/lint/type-sources"
import { createRuleTester } from "~/src/lib/testing/lib/rule-tester"

const ruleTester = createRuleTester()

const id = { messageId: "id" }
const once = { messageId: "once" }
const placement = { messageId: "placement" }
const rename = { messageId: "rename" }

ruleTester.run("no-renaming-alias", noRenamingAlias, {
  invalid: [
    { code: 'type CourseRow = Course["select"]', errors: [rename] },
    { code: 'export type LessonTitle = Course["editorLesson"]["title"]', errors: [rename] },
    { code: "type PolarOrder = models.Order", errors: [rename] },
    { code: "type Learner = User", errors: [rename] },
  ],
  valid: [
    "type Theme = (typeof THEMES)[number]",
    "type Status = (typeof STATUS)[keyof typeof STATUS]",
    'type Buyer = Pick<User["select"], "email" | "name">',
    'type CourseId = Awaited<ReturnType<typeof readCourse>>["id"]',
    "type Handler = (event: Event) => void",
    "interface Course { readonly id: string }",
  ],
})

ruleTester.run("no-single-use-type", noSingleUseType, {
  invalid: [
    { code: "interface Range { from: Date }\nconst days = (range: Range) => range.from", errors: [once] },
    { code: "type Range = { from: Date }\nconst days = (range: Range) => range.from", errors: [once] },
    { code: "interface Named { name: string }\nexport interface Person extends Named { age: number }", errors: [once] },
    { code: "interface Scope { A: string }\nconst read = (value: Scope.A) => value", errors: [once] },
  ],
  valid: [
    "interface Range { from: Date }\nconst first = (range: Range) => range.from\nconst last = (range: Range) => range.from",
    "export interface Range { from: Date }\nconst first = (range: Range) => range.from",
    "interface Range { from: Date }\nconst first = (range: Range) => range.from\nexport { Range }",
    "interface PanelProps { isOpen: boolean }\nconst Panel = ({ isOpen }: PanelProps) => <div hidden={!isOpen} />",
    "interface Tree { [key: string]: Tree | string }\nconst read = (tree: Tree) => tree",
    "interface Tree { [key: string]: Tree | string }",
    "interface Unused { name: string }",
    "const read = (value: Imported) => value",
    { code: "type Side = Edge | Corner\nconst read = (side: Side) => side", filename: "src/presentation/components/shadcn/sheet.tsx" },
  ],
})

ruleTester.run("ids-from-tables", idsFromTables, {
  invalid: [
    { code: "const read = ({ courseId }: { readonly courseId: string }) => courseId", errors: [id] },
    { code: "interface Lookup { userId?: string | null }", errors: [id] },
    { code: "interface Lookup { lessonAttachmentId: string }", errors: [id] },
  ],
  valid: [
    'const read = ({ courseId }: { readonly courseId: Course["select"]["id"] }) => courseId',
    "interface Lookup { requestId: string }",
    "interface Lookup { coreId: string }",
    "interface Lookup { userId }",
    "interface Lookup { userId: number }",
    "const ids = { userId: 'user-1' }",
  ],
})

ruleTester.run("zod-in-zod-files", zodInZodFiles, {
  invalid: [
    { code: "const input = zod.object({ id: zod.uuid(), name: zod.string().min(1) })", errors: [placement] },
    { code: "const status = zod.enum(STATUSES).safeParse(value)", errors: [placement] },
    { code: "const form = courseZodSchemas.updateCourse.omit({ id: true })", errors: [placement] },
    { code: "const form = courseSchema.extend({ note: field })", errors: [placement] },
    { code: "const form = courseSchema.partial().pick({ title: true })", errors: [placement] },
    { code: "const form = this.courseSchema.pick({ title: true })", errors: [placement] },
    {
      code: "const row = zod.object({ id: zod.string() })",
      errors: [placement],
      filename: "/app/src/modules/course/__test__/course.test.ts",
    },
  ],
  valid: [
    "const input = courseZodSchemas.updateCourse.parse(value)",
    'export const Route = createFileRoute("/")({ validateSearch: zod.object({ page: searchParam(zod.int()) }) })',
    "type Input = zod.infer<typeof courseZodSchemas.updateCourse>",
    "const names = names.concat(others)",
    "const fields = pick(columns)",
    "const parts = [first].extend(more)",
    {
      code: "const courseZodSchemas = { createCourse: zod.object({ title: zod.string() }) }",
      filename: "/app/src/modules/course/course.zod.ts",
    },
    { code: "const page = zod.int().min(1)", filename: "/app/src/modules/_core/zod/pagination.ts" },
    "zod.config({ jitless: true })",
    "const message = zod.prettifyError(error)",
  ],
})
