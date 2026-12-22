import { noDestructuringRename } from "~/src/platform/lint/destructuring-renames"
import { createRuleTester } from "~/src/platform/testing/lib/rule-tester"

const ruleTester = createRuleTester()

const rename = { messageId: "rename" }

ruleTester.run("no-destructuring-rename", noDestructuringRename, {
  invalid: [
    { code: "const { stdout: output } = result", errors: [rename] },
    { code: "const { stdout: output = '' } = result", errors: [rename] },
    { code: "const { data: sessions, error: failure } = response", errors: [rename, rename] },
    { code: "const { filters: { back: previous } } = messages", errors: [rename] },
    { code: "const read = ({ path: specifier }) => specifier", errors: [rename] },
    { code: "function read({ path: specifier }) {\n  return specifier\n}", errors: [rename] },
    { code: "test('opens', async ({ page: tab }) => {\n  await tab.goto('/')\n})", errors: [rename] },
    { code: "const Tile = ({ label: title }: TileProps) => <p>{title}</p>", errors: [rename] },
    { code: "try {\n  run()\n} catch ({ message: reason }) {\n  log(reason)\n}", errors: [rename] },
    { code: "let output\n;({ stdout: output } = result)", errors: [rename] },
    { code: "const { host: HOST } = new URL(origin)", errors: [rename] },
    { code: "const { body: Mdx } = compiledPost(path)", errors: [rename] },
    { code: "const Tile = ({ icon: Icon, rowActions: RowActions }: TileProps) => <Icon />", errors: [rename, rename] },
    { code: "const { ROUTE: route, html: markup } = values", errors: [rename] },
  ],
  valid: [
    "const { stdout } = result",
    "const { stdout = '' } = result",
    "const { data, ...rest } = response",
    "const { filters: { back } } = messages",
    "const { default: Mdx } = await load()",
    "const { package: name, class: kind, delete: remove } = entry",
    "const { 'stdout': output, [key]: value } = result",
    "const { html_url: url, user_id: userId } = pull",
    "const { CLAUDE_PROJECT_DIR: root, ROUTES: paths } = environment",
    "const { filters: [first] } = messages",
    ";({ stdout: this.output } = result)",
    "const text = { stdout: output }",
  ],
})
