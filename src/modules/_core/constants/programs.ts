export const PROGRAMS = {
  APPLY_ARGUMENT: "--apply",
  DIRECTORIES: ["/usr/bin", "/bin", "/usr/sbin", "/sbin", "/usr/local/bin", "/opt/homebrew/bin"],
  EXIT_CODE: {
    FAILURE: 1,
    SUCCESS: 0,
  },
  OUTPUT: { CAPTURE: "capture", INHERIT: "inherit" },
  PACKAGE: {
    PLAYWRIGHT: "playwright",
    REMOTION: "remotion",
    TSC: "tsc",
    VP: "vp",
  },
  SYSTEM: {
    CWEBP: "cwebp",
    DOCKER: "docker",
    ENV: "env",
    FFMPEG: "ffmpeg",
    FFPROBE: "ffprobe",
    GH: "gh",
    GIT: "git",
    IMG2WEBP: "img2webp",
    LSOF: "lsof",
    MKFIFO: "mkfifo",
    OPENSSL: "openssl",
  },
  VARIABLE: {
    FFMPEG: "FFMPEG",
    FFPROBE: "FFPROBE",
    VP: "VP",
  },
} as const
