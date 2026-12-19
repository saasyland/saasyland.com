import { noPassThroughProps } from "~/src/platform/lint/pass-through-props"
import { createRuleTester } from "~/src/platform/testing/lib/rule-tester"

const tester = createRuleTester()

const passThrough = { messageId: "passThrough" }
const hookValue = { messageId: "hookValue" }

const CHILD = 'import { Child } from "~/src/presentation/components/custom/child"\n'

tester.run("no-pass-through-props", noPassThroughProps, {
  invalid: [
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
    `${CHILD}const Parent = ({ offset = 4, ...props }) => <Child offset={offset} {...props} />`,
  ],
})
