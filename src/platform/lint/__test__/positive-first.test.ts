import { positiveFirst } from "~/src/platform/lint/positive-first"
import { createRuleTester } from "~/src/platform/testing/lib/rule-tester"

const ruleTester = createRuleTester()

const errors = [{ messageId: "negated" }]

ruleTester.run("positive-first", positiveFirst, {
  invalid: [
    {
      code: "const read = () => {\n  if (!row) {\n    throw missing\n  }\n\n  return row\n}",
      errors,
      output: "const read = () => {\n  if ((row)) {\nreturn row\n}\n\nthrow missing\n}",
    },
    {
      code: "const read = () => {\n  if (!row) throw missing\n  return row\n}",
      errors,
      output: "const read = () => {\n  if ((row)) {\nreturn row\n}\n\nthrow missing\n}",
    },
    {
      code: "const save = () => {\n  if (!ready) {\n    return\n  }\n\n  store()\n}",
      errors,
      output: "const save = () => {\n  if ((ready)) {\nstore()\n}\n}",
    },
    {
      code: "const save = () => {\n  if (!ready) {\n    warn()\n\n    return\n  }\n\n  store()\n}",
      errors,
      output: "const save = () => {\n  if ((ready)) {\nstore()\n\nreturn\n}\n\nwarn()\n}",
    },
    {
      code: "const save = () => {\n  if (!ready) {\n    warn()\n  }\n}",
      errors,
      output: "const save = () => {\n  if ((ready)) {\nreturn\n}\n\nwarn()\n}",
    },
    {
      code: "const save = () => {\n  if (open) {\n    if (!ready) {\n      warn()\n    }\n  }\n}",
      errors,
      output: "const save = () => {\n  if (open) {\n    if ((ready)) {\nreturn\n}\n\nwarn()\n}\n}",
    },
    {
      code: "const read = () => {\n  if (state !== STATE.READY) {\n    return fallback\n  }\n\n  return value\n}",
      errors,
      output: "const read = () => {\n  if (state === STATE.READY) {\nreturn value\n}\n\nreturn fallback\n}",
    },
    {
      code: 'const read = () => {\n  if (!row || row.key === "" || row.state !== STATE.READY) {\n    return fallback\n  }\n\n  return row\n}',
      errors,
      output:
        'const read = () => {\n  if ((((row) && row.key !== "") && row.state === STATE.READY)) {\nreturn row\n}\n\nreturn fallback\n}',
    },
    {
      code: "const read = () => {\n  if (!first && !second) {\n    return fallback\n  }\n\n  return value\n}",
      errors,
      output: "const read = () => {\n  if (((first) || (second))) {\nreturn value\n}\n\nreturn fallback\n}",
    },
    {
      code: "const read = () => {\n  if (!row) {\n    return fallback\n  }\n\n  const name = row.name\n\n  return name\n}",
      errors,
      output: "const read = () => {\n  if ((row)) {\nconst name = row.name\n\n  return name\n}\n\nreturn fallback\n}",
    },
    {
      code: "const save = () => {\n  if (!row) {\n    throw missing\n  }\n\n  if (!allowed) {\n    throw refused\n  }\n\n  store()\n}",
      errors,
      output: "const save = () => {\n  if (!row) {\n    throw missing\n  }\n\n  if ((allowed)) {\nstore()\n\nreturn\n}\n\nthrow refused\n}",
    },
    {
      code: "const save = () => {\n  if (!ready) {\n  }\n}",
      errors,
      output: "const save = () => {\n  if ((ready)) {\n\n}\n}",
    },
    {
      code: "const read = () => {\n  if (row === undefined || !allowed) {\n    return fallback\n  }\n\n  return row\n}",
      errors,
      output: "const read = () => {\n  if ((row !== undefined && (allowed))) {\nreturn row\n}\n\nreturn fallback\n}",
    },
  ],
  valid: [
    "const read = () => { if (row) { return row } throw missing }",
    "const read = () => { if (!row) { throw missing } else { return row } }",
    "const read = () => { if (row === undefined) { return fallback } return row }",
    "const read = () => { if (row !== undefined) { return row } return fallback }",
    'const read = () => { if (key !== "") { return key } return fallback }',
    "const read = () => { if (count !== 0) { return count } return fallback }",
    "const read = () => { if (!row) { throw missing } if (allowed) { return row } throw refused }",
    "const read = () => { if (!row) { throw missing } const name = row.name; if (name === known) { return name } return fallback }",
    "const read = () => { if (!row) { row = create() } return row }",
    "const read = () => { if (!row || count > limit) { return fallback } return row }",
    "const read = () => { if (!row ?? other) { return fallback } return row }",
    "const read = () => { for (const row of rows) { if (!row) { warn() } } }",
    "const read = () => { for (const row of rows) { if (!row) { return fallback } store(row) } return rows }",
    "const save = () => { if (!ready) {} store() }",
    "if (!ready) { warn() }",
    "if (!ready) warn()",
    "while (busy) if (!ready) warn()",
  ],
})
