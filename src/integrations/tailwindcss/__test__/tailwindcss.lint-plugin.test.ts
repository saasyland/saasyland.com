import { canonicalClasses, noConflictingClasses } from "~/src/integrations/tailwindcss/tailwindcss.lint-plugin"

import { createRuleTester } from "~/src/lib/testing/lib/rule-tester"

const ruleTester = createRuleTester()

const canonical = { messageId: "canonical" }
const conflict = { messageId: "conflict" }

ruleTester.run("canonical-classes", canonicalClasses, {
  invalid: [
    {
      code: 'const tabs = "flex p-[3px]"',
      errors: [canonical],
      output: 'const tabs = "flex p-0.75"',
    },
    {
      code: 'const tint = cn("text-(--ring)", { "text-[color:var(--ring)]": active })',
      errors: [canonical, canonical],
      output: 'const tint = cn("text-ring", { "text-ring": active })',
    },
    {
      code: 'const pin = cn("sticky", { "start-(--pin)": !end, "end-(--pin)": end })',
      errors: [canonical, canonical],
      output: 'const pin = cn("sticky", { "inset-s-(--pin)": !end, "inset-e-(--pin)": end })',
    },
    {
      code: `const separator = "after:content-['·'_/_'']"`,
      errors: [canonical],
      output: `const separator = "after:content-['·'/'']"`,
    },
    {
      code: `const row = \`p-[3px] \${tone} flex-[2]\``,
      errors: [canonical, canonical],
      output: `const row = \`p-0.75 \${tone} flex-2\``,
    },
    {
      code: "const card = tw`[mask-image:linear-gradient(black,transparent)]`",
      errors: [canonical],
      output: "const card = tw`mask-[linear-gradient(black,transparent)]`",
    },
    {
      code: `const fixture = '<p class="p-[3px]"><b className="flex-[2]">'`,
      errors: [canonical, canonical],
      output: `const fixture = '<p class="p-0.75"><b className="flex-2">'`,
    },
  ],
  valid: [
    'const tabs = "flex p-0.75 wrap-break-word"',
    'const label = "Hello, world"',
    'const empty = ""',
    `const size = \`px-\${size} \${size}p-[3px] p-[3px]\${size}\``,
    'it("p-[3px]", () => {})',
    "it(`p-[3px]`, () => {})",
    "const answer = 42",
  ],
})

ruleTester.run("no-conflicting-classes", noConflictingClasses, {
  invalid: [
    { code: 'const tint = "text-[#ff0000] text-ring"', errors: [conflict] },
    { code: 'const box = "p-2 group/box p-4"', errors: [conflict] },
    { code: 'const box = "flex flex"', errors: [conflict] },
    { code: 'const box = "md:hover:p-2 md:hover:p-4 m-2 m-4"', errors: [conflict, conflict] },
    { code: 'const Box = () => <div className="field-grid p-2 p-4" />', errors: [conflict] },
    { code: 'const Box = () => <Sheet contentClassName={cn("field-grid p-2 p-4")} />', errors: [conflict] },
    { code: "const box = `p-2 p-4`", errors: [conflict] },
  ],
  valid: [
    'const box = "p-2 md:p-4 px-3 shadow-sm ring-2 translate-x-1 translate-y-2"',
    'const box = cn("p-2", { "p-4": wide })',
    'const sentence = "the table contents stay hidden"',
    'const Figure = () => <img alt="A table block stays hidden" className="size-4" />',
    'it("block hidden", () => {})',
  ],
})
