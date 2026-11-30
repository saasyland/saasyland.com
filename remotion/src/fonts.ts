import { loadFont as loadGeist } from "@remotion/google-fonts/Geist"
import { loadFont as loadGeistMono } from "@remotion/google-fonts/GeistMono"

const SUBSETS: ("cyrillic" | "latin" | "latin-ext")[] = ["cyrillic", "latin", "latin-ext"]

const geist = loadGeist("normal", { subsets: SUBSETS, weights: ["400", "500", "600"] })
const geistMono = loadGeistMono("normal", { subsets: SUBSETS, weights: ["400"] })

export const SANS = geist.fontFamily
export const MONO = geistMono.fontFamily
