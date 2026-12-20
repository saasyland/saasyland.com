import { noInert, startingEndValue, transitionNamesProperty } from "~/src/platform/lint/performance-plugin"
import { createRuleTester } from "~/src/platform/testing/lib/rule-tester"

const ruleTester = createRuleTester()

const transform = { messageId: "transform" }
const end = { messageId: "end" }
const inert = { messageId: "inert" }

ruleTester.run("transition-names-property", transitionNamesProperty, {
  invalid: [
    { code: 'const Press = () => <a className="transition-[background-color,transform] active:translate-y-px" />', errors: [transform] },
    { code: 'const Line = () => <span className="transition-[opacity,transform] group-aria-expanded:scale-y-0" />', errors: [transform] },
    { code: 'const Submit = () => <Button className="h-11 transition-[background-color,color,transform]" />', errors: [transform] },
    { code: 'const CTA = { primary: "inline-flex transition-[transform] hover:-translate-y-0.5" }', errors: [transform] },
    { code: `const Item = ({ tone }) => <li className={\`\${tone} transition-[opacity,transform]\`} />`, errors: [transform] },
    { code: "const press = tw`\\unknown transition-[opacity,transform]`", errors: [transform] },
  ],
  valid: [
    'it("keeps transition-[transform] off the buttons", () => {})',
    'const Press = () => <a className="transition-[background-color,translate] active:translate-y-px" />',
    'const Line = () => <span className="transition-[opacity,scale] group-aria-expanded:scale-y-0" />',
    'const Drawer = () => <div className="transform-[translate3d(var(--x),0,0)] transition-[transform,height,opacity]" />',
    'const Layer = () => <div className="transform-gpu transition-[transform]" />',
    'const Card = () => <div className="transition-transform hover:scale-105" />',
    'const Field = () => <input className="transition-[border-color,box-shadow]" />',
    'const note = "a transform of the page"',
  ],
})

ruleTester.run("starting-end-value", startingEndValue, {
  invalid: [
    {
      code: 'const Menu = () => <div className="transition-[opacity,translate] starting:-translate-y-2 starting:opacity-0" />',
      errors: [end],
    },
    { code: 'const Pop = () => <div className="scale-100 starting:translate-x-4" />', errors: [end] },
    { code: 'const Wide = () => <div className="md:translate-y-0 starting:-translate-y-2" />', errors: [end] },
    { code: 'const Spin = () => <div className="starting:rotate-12 starting:scale-95 scale-100" />', errors: [end] },
  ],
  valid: [
    "it(`moves starting:-translate-y-2 into view`, () => {})",
    'const Menu = () => <div className="translate-y-0 transition-[opacity,translate] starting:-translate-y-2 starting:opacity-0" />',
    'const Pop = () => <div className="translate-x-0 starting:translate-x-4" />',
    'const Wide = () => <div className="translate-y-0 md:starting:-translate-y-2" />',
    'const Spin = () => <div className="rotate-0 starting:rotate-12 scale-100 starting:scale-95" />',
    'const Fade = () => <div className="starting:opacity-0" />',
    'const Slide = () => <div className="data-[open]:translate-x-0 data-[open]:starting:-translate-x-full" />',
  ],
})

ruleTester.run("no-inert", noInert, {
  invalid: [
    { code: "const Page = () => <main inert />", errors: [inert] },
    { code: "const Page = ({ open }) => <main inert={open} />", errors: [inert] },
    { code: "element.inert = true", errors: [inert] },
    { code: 'document.body.setAttribute("inert", "")', errors: [inert] },
    { code: 'main.toggleAttribute("inert", open)', errors: [inert] },
  ],
  valid: [
    'const Page = () => <main aria-hidden="true" />',
    "const isInert = element.inert",
    'element.setAttribute("aria-hidden", "true")',
    "const inert = escape(value)",
    "element.setAttribute(inert, value)",
    "element.setAttribute()",
    "element.hidden = true",
    "inert = open",
  ],
})
