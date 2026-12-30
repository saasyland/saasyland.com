import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vite-plus/test"

import { chosenFile } from "~/src/lib/files/chosen-file"

const severalFilesInput = (): HTMLInputElement => {
  const input = document.createElement("input")
  input.type = "file"
  input.multiple = true

  return input
}

describe("chosen file", () => {
  it("is the first file of the list", async () => {
    const input = severalFilesInput()
    const cover = new File(["cover"], "cover.png", { type: "image/png" })
    await userEvent.setup().upload(input, [cover, new File(["logo"], "logo.png", { type: "image/png" })])

    expect(chosenFile(input.files)).toBe(cover)
  })

  it.each([
    ["an empty list", severalFilesInput().files],
    ["no list", null],
  ])("is missing for %s", (_, files) => {
    expect(chosenFile(files)).toBeUndefined()
  })
})
