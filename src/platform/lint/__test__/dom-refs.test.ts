import { domOnlyRefs } from "~/src/platform/lint/dom-refs"
import { createRuleTester } from "~/src/platform/testing/lib/rule-tester"

const ruleTester = createRuleTester()

const value = { messageId: "value" }

const REF = 'import { useRef } from "react"\n'

ruleTester.run("dom-only-refs", domOnlyRefs, {
  invalid: [
    { code: `${REF}const pressed = useRef(false)`, errors: [value] },
    { code: `${REF}const node = useRef(null)`, errors: [value] },
    { code: `${REF}const restore = useRef<() => void>(noop)`, errors: [value] },
    { code: `${REF}const row = useRef<TData>(undefined)`, errors: [value] },
    { code: `${REF}const pick = useRef<HTMLDivElement | Row>(null)`, errors: [value] },
    { code: `${REF}const empty = useRef<null>(null)`, errors: [value] },
    { code: `${REF}const timer = useRef<ReturnType<typeof setTimeout>>(undefined)`, errors: [value] },
    { code: 'import { useRef as useBox } from "react"\nconst box = useBox(0)', errors: [value] },
  ],
  valid: [
    `${REF}const button = useRef<HTMLButtonElement>(null)`,
    `${REF}const anchor = useRef<HTMLDivElement | null>(null)`,
    `${REF}const article = useRef<HTMLElement>(null)`,
    `${REF}const icon = useRef<SVGSVGElement>(null)`,
    'import { useRef } from "./refs"\nconst count = useRef(0)',
    'import useRef from "react"\nconst count = useRef(0)',
    'import { useState } from "react"\nconst [count] = useState(0)',
    `${REF}const count = refs.useRef(0)`,
  ],
})
