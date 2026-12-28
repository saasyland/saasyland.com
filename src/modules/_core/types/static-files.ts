export interface StaticFiles {
  draw: () => Promise<Buffer | Uint8Array | string>
}
