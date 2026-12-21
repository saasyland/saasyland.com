import { assert, vi } from "vite-plus/test"

export const runElementHandler = vi.defineHelper(
  async ({
    element,
    registered,
    selector,
  }: {
    readonly element: object
    readonly registered: Iterable<readonly [string, HTMLRewriterElementContentHandlers]>
    readonly selector: string
  }): Promise<void> => {
    const handlers = new Map(registered).get(selector)
    assert(handlers, `No handler is registered for ${selector}`)
    const run = handlers.element?.bind(handlers)
    assert(run, `The handlers of ${selector} read no element`)

    await Reflect.apply(run, handlers, [element])
  },
)
