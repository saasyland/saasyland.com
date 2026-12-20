import { useSyncExternalStore } from "react"

import { MutationObserver, type MutationOptions, type QueryClient, useQueryClient } from "@tanstack/react-query"

import { COURSE_QUERY_KEYS } from "~/src/modules/course/course.constants"
import { courseEditorMutation } from "~/src/modules/course/course.utils"
import { cancelVideoUploadMutation } from "~/src/modules/video-upload/use-cases/cancel-video-upload"
import { completeVideoUploadMutation } from "~/src/modules/video-upload/use-cases/complete-video-upload"
import { startVideoUploadMutation } from "~/src/modules/video-upload/use-cases/start-video-upload"
import { uploadVideoPartMutation } from "~/src/modules/video-upload/use-cases/upload-video-part"
import {
  VIDEO_UPLOAD_CONCURRENCY,
  VIDEO_UPLOAD_PART_ATTEMPTS,
  VIDEO_UPLOAD_RETRY_DELAY_MS,
} from "~/src/modules/video-upload/video-upload.constants"
import { partFormData, uploadPartCount, uploadPartLength } from "~/src/modules/video-upload/video-upload.files"

import { wait } from "~/src/lib/duration"

const PART_NUMBER_BASE = 1

export const LOCAL_UPLOAD_PHASE = {
  FAILED: "failed",
  UPLOADING: "uploading",
} as const

export interface LocalVideoUpload {
  readonly error?: Error
  readonly file: File
  readonly phase: (typeof LOCAL_UPLOAD_PHASE)[keyof typeof LOCAL_UPLOAD_PHASE]
  readonly uploadId?: string
  readonly uploadedBytes: number
}

interface PartPlan {
  readonly file: File
  readonly partBytes: number
  readonly queryClient: QueryClient
  readonly signal: AbortSignal
  readonly uploadId: string
}

const uploads = new Map<string, LocalVideoUpload>()
const controllers = new Map<string, AbortController>()
const listeners = new Set<() => void>()

const warnBeforeLeaving = (event: BeforeUnloadEvent): void => {
  event.preventDefault()
}

const isUploading = (): boolean => [...uploads.values()].some(({ phase }) => phase === LOCAL_UPLOAD_PHASE.UPLOADING)

const announce = (): void => {
  window.removeEventListener("beforeunload", warnBeforeLeaving)
  if (isUploading()) {
    window.addEventListener("beforeunload", warnBeforeLeaving)
  }

  for (const listener of listeners) {
    listener()
  }
}

const publish = ({ lessonId, upload }: { readonly lessonId: string; readonly upload: LocalVideoUpload }): void => {
  uploads.set(lessonId, upload)
  announce()
}

const forget = (lessonId: string): void => {
  uploads.delete(lessonId)
  announce()
}

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener)

  return () => {
    listeners.delete(listener)
  }
}

const run = <TData, TVariables>({
  options,
  queryClient,
  variables,
}: {
  readonly options: MutationOptions<TData, Error, TVariables>
  readonly queryClient: QueryClient
  readonly variables: TVariables
}) => new MutationObserver(queryClient, options).mutate(variables)

const sendPart = async ({
  attempt = PART_NUMBER_BASE,
  partNumber,
  plan,
}: {
  readonly attempt?: number
  readonly partNumber: number
  readonly plan: PartPlan
}): Promise<void> => {
  plan.signal.throwIfAborted()
  const start = (partNumber - PART_NUMBER_BASE) * plan.partBytes
  const part = plan.file.slice(start, start + uploadPartLength({ partBytes: plan.partBytes, partNumber, sizeBytes: plan.file.size }))

  try {
    await run({
      options: uploadVideoPartMutation,
      queryClient: plan.queryClient,
      variables: partFormData({ part, partNumber, uploadId: plan.uploadId }),
    })
  } catch (error) {
    if (attempt >= VIDEO_UPLOAD_PART_ATTEMPTS) {
      throw error
    }

    await wait(VIDEO_UPLOAD_RETRY_DELAY_MS * attempt)
    await sendPart({ attempt: attempt + 1, partNumber, plan })
  }
}

const sendParts = async (plan: PartPlan & { readonly lessonId: string; readonly queue: Iterator<number> }): Promise<void> => {
  const next = plan.queue.next()
  if (next.done === true) {
    return
  }

  const partNumber = next.value
  await sendPart({ partNumber, plan })

  const current = uploads.get(plan.lessonId)
  if (current) {
    const length = uploadPartLength({ partBytes: plan.partBytes, partNumber, sizeBytes: plan.file.size })
    publish({ lessonId: plan.lessonId, upload: { ...current, uploadedBytes: current.uploadedBytes + length } })
  }

  await sendParts(plan)
}

const transfer = async ({
  controller,
  file,
  lessonId,
  queryClient,
}: {
  readonly controller: AbortController
  readonly file: File
  readonly lessonId: string
  readonly queryClient: QueryClient
}): Promise<void> => {
  const started = await run({
    options: startVideoUploadMutation,
    queryClient,
    variables: {
      fileName: file.name,
      lastModified: file.lastModified,
      lessonId,
      sizeBytes: file.size,
    },
  })
  const plan = { file, partBytes: started.partBytes, queryClient, signal: controller.signal, uploadId: started.uploadId }
  const done = new Set<number>(started.parts)
  const queue = Array.from(
    { length: uploadPartCount({ partBytes: started.partBytes, sizeBytes: file.size }) },
    (_, index) => index + PART_NUMBER_BASE,
  )
  const uploadedBytes = [...done].reduce(
    (total, partNumber) => total + uploadPartLength({ partBytes: started.partBytes, partNumber, sizeBytes: file.size }),
    0,
  )

  publish({ lessonId, upload: { file, phase: LOCAL_UPLOAD_PHASE.UPLOADING, uploadId: started.uploadId, uploadedBytes } })

  const pending = { ...plan, lessonId, queue: queue.filter((partNumber) => !done.has(partNumber)).values() }
  await Promise.all(
    Array.from({ length: VIDEO_UPLOAD_CONCURRENCY }, () =>
      sendParts(pending).catch((error: unknown) => {
        controller.abort(error)
      }),
    ),
  )
  controller.signal.throwIfAborted()
  await run({
    options: courseEditorMutation({ ...completeVideoUploadMutation, queryClient }),
    queryClient,
    variables: { uploadId: started.uploadId },
  })
}

export const uploadLessonVideo = async ({
  file,
  lessonId,
  queryClient,
}: {
  readonly file: File
  readonly lessonId: string
  readonly queryClient: QueryClient
}): Promise<void> => {
  controllers.get(lessonId)?.abort()
  const controller = new AbortController()
  controllers.set(lessonId, controller)
  publish({ lessonId, upload: { file, phase: LOCAL_UPLOAD_PHASE.UPLOADING, uploadedBytes: 0 } })

  try {
    await transfer({ controller, file, lessonId, queryClient })
    forget(lessonId)
  } catch (error) {
    if (controllers.get(lessonId) === controller) {
      publish({
        lessonId,
        upload: {
          file,
          uploadedBytes: 0,
          ...uploads.get(lessonId),
          error: error instanceof Error ? error : new Error(String(error)),
          phase: LOCAL_UPLOAD_PHASE.FAILED,
        },
      })
    }
  } finally {
    if (controllers.get(lessonId) === controller) {
      controllers.delete(lessonId)
    }
  }
}

const cancelLessonVideoUpload = async ({
  lessonId,
  queryClient,
  uploadId,
}: {
  readonly lessonId: string
  readonly queryClient: QueryClient
  readonly uploadId: string
}): Promise<void> => {
  controllers.get(lessonId)?.abort()
  controllers.delete(lessonId)
  forget(lessonId)

  if (uploadId.length > 0) {
    await run({ options: cancelVideoUploadMutation, queryClient, variables: { uploadId } })
  }

  await queryClient.invalidateQueries({ queryKey: COURSE_QUERY_KEYS.ALL })
}

export const useVideoUpload = (lessonId: string) => {
  const queryClient = useQueryClient()

  const read = (): LocalVideoUpload | undefined => uploads.get(lessonId)
  const upload = useSyncExternalStore(subscribe, read, read)

  return {
    cancel: (uploadId = "") => cancelLessonVideoUpload({ lessonId, queryClient, uploadId: upload?.uploadId ?? uploadId }),
    start: (file: File) => uploadLessonVideo({ file, lessonId, queryClient }),
    upload,
  }
}

export type VideoUpload = ReturnType<typeof useVideoUpload>
