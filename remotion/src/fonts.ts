import { loadFont as loadGeist } from "@remotion/google-fonts/Geist"
import { loadFont as loadGeistMono } from "@remotion/google-fonts/GeistMono"

const SUBSETS: ("cyrillic" | "latin" | "latin-ext")[] = ["cyrillic", "latin", "latin-ext"]

loadGeist("normal", { subsets: SUBSETS, weights: ["400", "500", "600"] })
loadGeistMono("normal", { subsets: SUBSETS, weights: ["400"] })
