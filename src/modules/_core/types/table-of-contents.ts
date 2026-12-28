export interface TableOfContents {
  layout: {
    readonly glide: number
    readonly line: number
    readonly sections: readonly TableOfContents["section"][]
  }
  section: {
    readonly entry: {
      readonly height: number
      readonly top: number
    }
    readonly heading: number
    readonly url: string
  }
}
