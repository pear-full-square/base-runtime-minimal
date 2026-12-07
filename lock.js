// The runtime's lock: running means its lock held. An operating system's
// lock on <dir>/runtime.lock (fs-native-extensions: on Linux an open file
// description's, released when its holder ends), held by the runtime for
// its life, its pid written in the file. A pid alone is never trusted.
//   held(file)   whether the lock is held: tried, and given back at once
//   alive(pid)   whether a process is there and not ended (a zombie, its
//                end not yet collected, is ended)
import { openSync, closeSync, existsSync, readFileSync } from 'bare-fs'
import fsx from 'fs-native-extensions'
import os from 'bare-os'

// The lock's file in a deployment's folder: named here, once.
export const LOCK = 'runtime.lock'

export function held (file) {
  if (!existsSync(file)) return false
  const fd = openSync(file, 'r+')
  try {
    if (!fsx.tryLock(fd)) return true
    fsx.unlock(fd)
    return false
  } finally { closeSync(fd) }
}

export function alive (pid) {
  // catch: no such process: not alive
  try { os.kill(pid, 0) } catch { return false }
  // its state, where the system says it (Linux): Z, ended, its end not collected
  if (!existsSync('/proc/self/stat')) return true
  // catch: gone meanwhile: not alive
  try { return readFileSync(`/proc/${pid}/stat`, 'utf8').replace(/^.*\) /s, '')[0] !== 'Z' } catch { return false }
}
