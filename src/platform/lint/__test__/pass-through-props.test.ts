import { noPassThroughProps } from "~/src/platform/lint/pass-through-props"
import { createRuleTester } from "~/src/platform/testing/lib/rule-tester"

const ruleTester = createRuleTester()

const passThrough = { messageId: "passThrough" }
const hookValue = { messageId: "hookValue" }

const CHILD = 'import { Child } from "~/src/presentation/components/custom/child"\n'

const PRIMITIVE = "src/presentation/components/shadcn/dropdown-menu.tsx"

const MENU = 'import { Popover } from "react-aria-components"\nconst Menu = ({ offset }) => <Popover offset={offset} />\n'

ruleTester.run("no-pass-through-props", noPassThroughProps, {
  invalid: [
    { code: `${CHILD}const Parent = ({ locale = "en-US" }) => <Child locale={locale} />`, errors: [passThrough] },
    {
      code: `${MENU}const SubMenu = ({ offset = getCurrentLocale() }) => <Menu offset={offset} />`,
      errors: [passThrough],
      filename: PRIMITIVE,
    },
    { code: `${MENU}const SubMenu = ({ offset = { x: 1 } }) => <Menu offset={offset} />`, errors: [passThrough], filename: PRIMITIVE },
    {
      code: `import { OFFSET } from "~/src/lib/offsets"\n${MENU}const SubMenu = ({ offset = OFFSET }) => <Menu offset={offset} />`,
      errors: [passThrough],
      filename: PRIMITIVE,
    },
    {
      code: `let offsetValue = 4\n${MENU}const SubMenu = ({ offset = offsetValue }) => <Menu offset={offset} />`,
      errors: [passThrough],
      filename: PRIMITIVE,
    },
    { code: `${CHILD}const Parent = ({ title }) => <Child title={title} />`, errors: [passThrough] },
    {
      code: `${CHILD}function Parent({ title, count }) {\n  return <Child count={count} title={title} />\n}`,
      errors: [passThrough, passThrough],
    },
    { code: "const Child = ({ title }) => <p>{title}</p>\nconst Parent = ({ title }) => <Child title={title} />", errors: [passThrough] },
    {
      code: `${CHILD}import { useLocale } from "use-intl/react"\nconst Parent = () => {\n  const locale = useLocale()\n  return <Child locale={locale} />\n}`,
      errors: [hookValue],
    },
    {
      code: `${CHILD}const Parent = () => {\n  const user = useSuspenseQuery(getCurrentSessionQuery).data?.user\n  return <Child name={user?.name} />\n}`,
      errors: [hookValue],
    },
    {
      code: `${CHILD}const Parent = () => {\n  const loaderData = Route.useLoaderData()\n  return <Child locale={loaderData.locale} />\n}`,
      errors: [hookValue],
    },
    {
      code: `${CHILD}const Parent = () => {\n  const { locale } = Route.useParams()\n  return <Child language={locale} />\n}`,
      errors: [hookValue],
    },
    {
      code: `${CHILD}const Parent = () => {\n  const language = useParams({ strict: false }).locale\n  return <Child language={language} />\n}`,
      errors: [hookValue],
    },
    {
      code: `${CHILD}const Parent = () => {\n  const language = getCurrentLocale()\n  return <Child language={language} />\n}`,
      errors: [hookValue],
    },
    {
      code: `${CHILD}const Parent = () => {\n  const user = useSuspenseQuery(getCurrentSessionQuery).data?.user || guest\n  return <Child user={user} />\n}`,
      errors: [hookValue],
    },
    {
      code: 'import { Grid } from "~/src/presentation/components/custom/grid"\nconst Parent = ({ rows }) => <Grid.Body rows={rows} />',
      errors: [passThrough],
    },
  ],
  valid: [
    `${CHILD}const Parent = ({ title }) => <Child title={title.toUpperCase()} />`,
    `${CHILD}const Parent = ({ title }) => (\n  <>\n    <h2>{title}</h2>\n    <Child title={title} />\n  </>\n)`,
    `${CHILD}const Parent = ({ children }) => <Child>{children}</Child>`,
    "const Parent = ({ title }) => <h2 title={title}>{title}</h2>",
    'import { Button } from "~/src/presentation/components/shadcn/button"\nconst Parent = ({ label }) => <Button aria-label={label} />',
    'import { Tooltip } from "react-aria-components"\nconst Parent = ({ delay }) => <Tooltip delay={delay} />',
    `${CHILD}const helper = ({ title }) => <Child title={title} />`,
    `${CHILD}const Parent = () => {\n  const t = useTranslations("page")\n  return <Child title={t("title")} />\n}`,
    `${CHILD}const Parent = ({ session }) => <Child id={session.id} label={session.label} />`,
    `${CHILD}const Parent = () => {\n  const label = "Close"\n  return <Child label={label} />\n}`,
    `${CHILD}const Parent = () => <Child title="Hello" disabled />`,
    `${CHILD}const Parent = () => {\n  const { posts } = useLoaderData()\n  return <Child posts={posts} />\n}`,
    `${CHILD}const Parent = () => {\n  const recent = Route.useLoaderData().posts.toSorted()\n  return <Child posts={recent} />\n}`,
    `${CHILD}const Parent = () => {\n  const { data } = useQuery(getCoursesQuery)\n  return <Child courses={data} />\n}`,
    `${CHILD}const Parent = () => {\n  const [locale, setLocale] = useState(DEFAULT_LOCALE)\n  return <Child locale={locale} onLocaleChange={setLocale} />\n}`,
    `${CHILD}const Parent = ({ issue }) => issue.translations.map((translation) => <Child key={translation.locale} locale={translation.locale} />)`,
    {
      code: `const SUB_CROSS_OFFSET = -3\n${MENU}const SubMenu = ({ crossOffset = SUB_CROSS_OFFSET, offset = 0, placement = "end top" }) => <Menu crossOffset={crossOffset} offset={offset} placement={placement} />`,
      filename: PRIMITIVE,
    },
  ],
})
