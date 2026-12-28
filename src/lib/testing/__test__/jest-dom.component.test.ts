import { describe, expect, expectTypeOf, it } from "vite-plus/test"

describe("the DOM matchers", () => {
  it("registers typed DOM matchers for synchronous and asynchronous assertions", async () => {
    const element = document.createElement("button")
    element.textContent = "Save changes"

    expect(element).toHaveTextContent(/save/iu)
    expect(element).not.toBeDisabled()

    expectTypeOf<ReturnType<typeof expect<HTMLButtonElement>>["toHaveTextContent"]>().returns.toEqualTypeOf<void>()
    expectTypeOf<ReturnType<typeof expect<HTMLButtonElement>>["toHaveTextContent"]>().parameter(0).toEqualTypeOf<string | RegExp>()

    expectTypeOf<ReturnType<typeof expect<Promise<HTMLButtonElement>>>["resolves"]["toHaveTextContent"]>().returns.toEqualTypeOf<
      Promise<void>
    >()

    await expect(Promise.resolve(element)).resolves.toHaveTextContent(/changes/iu)
    await expect.poll(() => element).toBeEnabled()
  })
})
