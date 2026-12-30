import { describe, expect, it } from "vite-plus/test"

import { jsonFileText } from "~/src/lib/encoding/json-file"

describe(jsonFileText, () => {
  it("writes a value as a JSON file is written by hand: indented by two spaces, with a line break at its end", () => {
    expect(jsonFileText({ name: "site", scripts: { dev: "vp dev" } })).toBe(
      '{\n  "name": "site",\n  "scripts": {\n    "dev": "vp dev"\n  }\n}\n',
    )
  })
})
