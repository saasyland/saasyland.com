import { noHandTypedDomProps } from "~/src/platform/lint/hand-typed-props"
import { createRuleTester } from "~/src/platform/testing/lib/rule-tester"

const tester = createRuleTester()

const handTyped = { messageId: "handTyped" }

const pending = [{ pending: true }]

tester.run("no-hand-typed-dom-props", noHandTypedDomProps, {
  invalid: [
    { code: "interface CardProps { readonly children: ReactNode; readonly title: string }", errors: [handTyped] },
    { code: "interface CardProps { readonly className?: string; readonly iconClassName?: string }", errors: [handTyped, handTyped] },
    {
      code: "interface CardProps { readonly id: string; readonly lang: string; readonly style: CSSProperties }",
      errors: [handTyped, handTyped, handTyped],
    },
    { code: 'interface CardProps { readonly "aria-label": string; readonly "data-state": string }', errors: [handTyped, handTyped] },
    { code: "type CardProps = { readonly className: string } & { readonly sizes: string }", errors: [handTyped, handTyped] },
    { code: "const Card = ({ children }: { readonly children: ReactNode }) => children", errors: [handTyped] },
    { code: "function Card({ className }: { readonly className: string }) { return className }", errors: [handTyped] },
    { code: "const Card = (props: { readonly href: string }) => props.href", errors: [handTyped] },
    { code: "interface CardProps { readonly title: string }", errors: [{ messageId: "stale" }], options: pending },
  ],
  valid: [
    "interface CardProps extends ComponentProps<'div'> { readonly title: string }",
    "interface CardProps extends Omit<ComponentProps<typeof Button>, 'id'> { readonly id: string }",
    "type CardProps = Omit<ComponentProps<'section'>, 'title'> & { readonly title: string }",
    "type CardProps = PropsWithChildren<{ readonly description: ReactNode }>",
    "type CardProps = HTMLAttributes<HTMLDivElement> & { readonly className: string }",
    "interface CardProps { readonly children: (open: boolean) => ReactNode }",
    "interface CardProps { readonly course: Course; readonly title: string; [key: string]: unknown }",
    "interface CardOptions { readonly className: string }",
    "const Card = ({ id }: ComponentProps<'div'>) => id",
    "const Card = ({ id }: CardProps) => id",
    "const Card = ([id]: readonly string[]) => id",
    "const card = ({ className }: { readonly className: string }) => className",
    "export default function ({ className }: { readonly className: string }) { return className }",
    "items.map(({ id }: { readonly id: string }) => id)",
    "const Card = () => null",
    "const Card = (props) => props",
    "interface CardProps { readonly 0: string; readonly [className]: string }",
    "interface CardProps extends React.ComponentProps<'div'> { readonly title: string }",
    "type CardProps = React.ComponentProps<'div'> & { readonly className: string }",
    { code: "interface CardProps { readonly className: string }", options: pending },
  ],
})
