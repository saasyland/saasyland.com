import type { LandingVideoProps } from "../../src/data/landing-videos"

export type VideoProps = { readonly [Key in keyof LandingVideoProps]: LandingVideoProps[Key] }
