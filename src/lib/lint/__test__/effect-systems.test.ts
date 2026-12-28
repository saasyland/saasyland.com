import { effectExternalSystem } from "~/src/lib/lint/effect-systems"
import { createRuleTester } from "~/src/lib/testing/lib/rule-tester"

const ruleTester = createRuleTester()

const unlisted = { messageId: "unlisted" }
const cleanup = { messageId: "cleanup" }

const EFFECT = 'import { useEffect } from "react"\n'

const LISTED = "src/hooks/browser/use-countdown.ts"

const WITHOUT_CLEANUP = "src/hooks/license/use-celebration.ts"

ruleTester.run("effect-external-system", effectExternalSystem, {
  invalid: [
    { code: `${EFFECT}useEffect(() => {\n  track()\n})`, errors: [unlisted], filename: "src/presentation/components/custom/banner.tsx" },
    { code: 'import { useLayoutEffect as useMeasure } from "react"\nuseMeasure(() => measure())', errors: [unlisted] },
    { code: `${EFFECT}useEffect(() => {\n  subscribe()\n})`, errors: [cleanup], filename: LISTED },
    { code: `${EFFECT}useEffect(() => {\n  if (off) {\n    return\n  }\n\n  subscribe()\n})`, errors: [cleanup], filename: LISTED },
    { code: `${EFFECT}useEffect(() => {\n  items.forEach((item) => {\n    return item\n  })\n})`, errors: [cleanup], filename: LISTED },
    { code: `${EFFECT}useEffect(subscribe, [])`, errors: [cleanup], filename: LISTED },
    { code: `${EFFECT}useEffect()`, errors: [cleanup], filename: LISTED },
  ],
  valid: [
    { code: `${EFFECT}useEffect(() => {\n  const query = subscribe()\n\n  return () => query.stop()\n}, [])`, filename: LISTED },
    { code: `${EFFECT}useEffect(function () {\n  return unsubscribe\n}, [])`, filename: LISTED },
    { code: `${EFFECT}useEffect(() => subscribe(), [])`, filename: LISTED },
    { code: `${EFFECT}useEffect(revalidate, [locale])`, filename: WITHOUT_CLEANUP },
    'import React, { useState } from "react"\nReact.useEffect(() => track())\nuseState(0)',
    'import { useEffect } from "~/src/hooks/use-effect"\nuseEffect(() => track())',
    'import { "useEffect" as useNamed } from "react"\nuseNamed(() => track())',
    "const run = () => track()\nrun()",
  ],
})
