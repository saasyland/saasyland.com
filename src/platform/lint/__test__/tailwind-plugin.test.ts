import { describe, expect, it } from "vite-plus/test"

import { canonicalClass, canonicalClasses, classFixes } from "~/src/platform/lint/tailwind-plugin"
import { createRuleTester } from "~/src/platform/testing/lib/rule-tester"

const tester = createRuleTester()

const canonical = { messageId: "canonical" }

tester.run("canonical-classes", canonicalClasses, {
  invalid: [
    {
      code: 'const Tabs = () => <div className="flex p-[3px]" />',
      errors: [canonical],
      output: 'const Tabs = () => <div className="flex p-0.75" />',
    },
    {
      code: 'const Pin = ({ end }) => <td className={cn("sticky", { "start-(--pin)": !end, "end-(--pin)": end })} />',
      errors: [canonical, canonical],
      output: 'const Pin = ({ end }) => <td className={cn("sticky", { "inset-s-(--pin)": !end, "inset-e-(--pin)": end })} />',
    },
    {
      code: `const Item = () => <li className="after:content-['·'_/_''] last:after:hidden" />`,
      errors: [canonical],
      output: `const Item = () => <li className="after:content-['·'/''] last:after:hidden" />`,
    },
    {
      code: 'const Note = () => <p className="break-words md:break-words break-words" />',
      errors: [canonical, canonical, canonical],
      output: 'const Note = () => <p className="wrap-break-word md:wrap-break-word wrap-break-word" />',
    },
    {
      code: `const Row = ({ tone }) => <div className={\`p-[3px] \${tone} flex-[2] \${tone}\`} />`,
      errors: [canonical, canonical],
      output: `const Row = ({ tone }) => <div className={\`p-0.75 \${tone} flex-2 \${tone}\`} />`,
    },
    {
      code: "const card = tw`[mask-image:linear-gradient(black,transparent)]`",
      errors: [canonical],
      output: "const card = tw`mask-[linear-gradient(black,transparent)]`",
    },
    {
      code: "const LIST = 'flex [scrollbar-width:none]'",
      errors: [canonical],
      output: "const LIST = 'flex scrollbar-none'",
    },
  ],
  valid: [
    'const Tabs = () => <div className="flex p-0.75 wrap-break-word" />',
    'const label = "Hello, world"',
    'const empty = ""',
    `const Size = ({ size }) => <div className={\`px-\${size} \${size}p-[3px] p-[3px]\${size}\`} />`,
    'it("renders p-[3px] as written", () => {})',
    "it(`renders p-[3px] as written`, () => {})",
    "const answer = 42",
  ],
})

describe("canonical Tailwind classes", () => {
  it("gives every class the form Tailwind's canonicalizer gives it, and leaves other words as they are", () => {
    expect([canonicalClass("min-w-[36rem]"), canonicalClass("min-w-[36rem]"), canonicalClass("Hello")]).toStrictEqual([
      "min-w-xl",
      "min-w-xl",
      "Hello",
    ])
  })

  it("lists each class of a class list that has another canonical form", () => {
    expect(classFixes("  border-border -ml-[38%]  h-[44rem] ")).toStrictEqual([
      { from: "-ml-[38%]", to: "ml-[-38%]" },
      { from: "h-[44rem]", to: "h-176" },
    ])
  })
})
