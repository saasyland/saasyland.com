export interface StaticHeaders {
  rule: { readonly headers: Readonly<Record<string, string>>; readonly path: string }
}
