export interface Sonarqube {
  parameters: Readonly<Record<string, string>>
  target: {
    readonly commit: string
    readonly name: string
    readonly ref: string
    readonly scope: Sonarqube["parameters"]
  }
}
