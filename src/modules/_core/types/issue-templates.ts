export interface IssueTemplates {
  template: {
    readonly acceptedSections?: readonly string[]
    readonly file: string
    readonly label: string
    readonly otherLabels: readonly string[]
    readonly parent?: string
    readonly sections: readonly string[]
    readonly type?: string
  }
}
