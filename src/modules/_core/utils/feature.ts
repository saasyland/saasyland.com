import { FEATURE } from "~/src/modules/_core/constants/feature"
import type { Feature } from "~/src/modules/_core/types/feature"

export const generationStatus = (isGenerated: boolean): Feature["status"] =>
  isGenerated ? FEATURE.STATUS.AVAILABLE : FEATURE.STATUS.ARRIVING

export const isAvailable = (status: Feature["status"]): boolean => status === FEATURE.STATUS.AVAILABLE
