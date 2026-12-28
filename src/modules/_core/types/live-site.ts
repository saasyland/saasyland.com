export interface LiveSite {
  check: {
    readonly cacheControl?: string
    readonly contentType: string
    readonly file?: LiveSite["file"]
    readonly path: string
    readonly post?: LiveSite["post"]
    readonly status?: number
  }
  file: {
    readonly contentType: string
    readonly name: string
    readonly reference: RegExp
  }
  post: {
    readonly body: Readonly<Record<string, string>>
    readonly findProblems: (received: { readonly answer: unknown; readonly origin: string }) => readonly string[]
    readonly name: string
  }
}
