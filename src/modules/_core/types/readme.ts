import type { Locator, Page } from "@playwright/test"

import type { User } from "~/src/modules/user/user.types"

export interface Readme {
  point: {
    readonly x: number
    readonly y: number
  }
  shotSession: {
    readonly shots: readonly {
      readonly file: string
      readonly height?: number
      readonly path: string
      readonly ready?: (page: Page) => Promise<void>
      readonly top?: number
    }[]
    readonly signIn?: Readme["signIn"]
  }
  signIn: {
    readonly email: User["select"]["email"]
    readonly from: string
    readonly password: string
    readonly secondStep?: { readonly at: string; readonly code: () => string }
    readonly to: string
  }
  view: {
    readonly hold: number
    readonly top: number
  }
  workspaceStop: {
    readonly open?: (page: Page) => Locator
    readonly views: readonly Readme["view"][]
  }
  workspaceTour: {
    readonly file: string
    readonly signIn: Readme["signIn"]
    readonly stops: readonly Readme["workspaceStop"][]
  }
}
