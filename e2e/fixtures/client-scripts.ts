import { BUILD_FILES_PATH_PREFIX } from "~/src/platform/static-files"

export const CLIENT_SCRIPT = new RegExp(String.raw`${BUILD_FILES_PATH_PREFIX}[\w.-]+\.js$`, "u")
