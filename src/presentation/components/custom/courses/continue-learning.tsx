import { type JSX, Suspense } from "react"

import { ContinueLearningCard } from "~/src/presentation/components/custom/courses/continue-learning-card"
import { ContinueLearningPending } from "~/src/presentation/components/custom/courses/continue-learning-pending"

export const ContinueLearning = (): JSX.Element => (
  <Suspense fallback={<ContinueLearningPending />}>
    <ContinueLearningCard />
  </Suspense>
)
