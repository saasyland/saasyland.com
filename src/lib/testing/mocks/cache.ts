import { vi } from "vite-plus/test"

const entries = new Map<string, Response>()

export const edgeCache = {
  entries,
  match: vi.fn<(request: Request) => Promise<Response | undefined>>((request) => Promise.resolve(entries.get(request.url)?.clone())),
  put: vi.fn<(request: Request, response: Response) => Promise<void>>((request, response) => {
    entries.set(request.url, response)

    return Promise.resolve()
  }),
}

export const stubEdgeCache = (): void => {
  entries.clear()
  vi.stubGlobal("caches", { open: () => Promise.resolve(edgeCache) })
}
