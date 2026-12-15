import { describe, expect, it } from "vite-plus/test"

import { namedSkills } from "~/src/platform/toolchain/skill-names"

const RESEND = "resend"
const REACT_EMAIL = "react-email"
const START_CORE = "start-core"

describe("namedSkills", () => {
  it("reads every skill named after the word skill or skills", () => {
    const source = `- Email: skills \`${REACT_EMAIL}\` and \`${RESEND}\`; docs.\n- Server: skill \`${START_CORE}\`.\n- A \`code-span\` alone.`

    expect(namedSkills(source)).toStrictEqual([REACT_EMAIL, RESEND, START_CORE])
  })
})
