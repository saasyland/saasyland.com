import type { LandingVideos } from "../../src/modules/_core/types/landing-videos"
import type { SCENE } from "./lib/app-tour"
import type { ORDERS } from "./lib/app-tour-orders"
import type { USERS } from "./lib/app-tour-users"

export interface Remotion {
  lesson: LandingVideos["course"]["chapters"][number]["lessons"][number]
  order: (typeof ORDERS)[number]
  scene: (typeof SCENE)[keyof typeof SCENE]
  user: (typeof USERS)[number]
  videoProps: { readonly [Key in keyof LandingVideos["props"]]: LandingVideos["props"][Key] }
}
