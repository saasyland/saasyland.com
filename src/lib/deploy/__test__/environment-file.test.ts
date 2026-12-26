import { parseEnv } from "node:util"
import { describe, expect, it } from "vite-plus/test"

import { setVariable } from "~/src/lib/deploy/environment-file"

const NAME = "AUTH_GITHUB_CLIENT_SECRET"

const VALUE = "0123456789abcdef0123456789abcdef01234567"

describe("setVariable", () => {
  it("fills in the variable on its own line and leaves every other line as it was", () => {
    const contents = `# sign-in\nAUTH_SECRET="a b#c"\n${NAME}=\n\nRESEND_API_KEY=re_1\n`

    expect(setVariable({ contents, name: NAME, value: VALUE })).toBe(
      `# sign-in\nAUTH_SECRET="a b#c"\n${NAME}=${VALUE}\n\nRESEND_API_KEY=re_1\n`,
    )
  })

  it("replaces every earlier value of the variable, so no old one wins", () => {
    const contents = `${NAME}=old\nAUTH_SECRET=secret\n${NAME}=older`

    expect(setVariable({ contents, name: NAME, value: VALUE })).toBe(`${NAME}=${VALUE}\nAUTH_SECRET=secret\n${NAME}=${VALUE}`)
  })

  it("adds a variable the file does not set after its last line, and not for a longer or commented name", () => {
    const contents = `${NAME}_OLD=old\n#${NAME}=commented\n\n\n`

    const result = setVariable({ contents, name: NAME, value: VALUE })

    expect(result).toBe(`${NAME}_OLD=old\n#${NAME}=commented\n${NAME}=${VALUE}\n`)
    expect({ ...parseEnv(result) }).toStrictEqual({ [NAME]: VALUE, [`${NAME}_OLD`]: "old" })
  })

  it.each(["", "two words", "a#b", "$HOME", '"quoted"', "line\nbreak"])(
    "refuses %j, which the file would not read back as it is",
    (value) => {
      expect(() => setVariable({ contents: "", name: NAME, value })).toThrow(`The value of ${NAME} is empty or holds a character`)
    },
  )
})
