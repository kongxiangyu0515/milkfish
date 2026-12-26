import ff from '@ffmpeg-installer/ffmpeg'
import probe from '@ffprobe-installer/ffprobe'
import { execFileSync } from 'node:child_process'
export const ffmpeg = process.env.FFMPEG_PATH || ff.path
export const ffprobe = process.env.FFPROBE_PATH || probe.path
export const output = 'outputs/codex/real-video-v6-'
export const cache = 'outputs/codex/.milkfish-v6'
export function run(...args: string[]) {
  return execFileSync(ffmpeg, ['-v', 'error', '-xerror', '-y', ...args], {
    windowsHide: true,
    maxBuffer: 128 * 1024 * 1024,
  })
}
