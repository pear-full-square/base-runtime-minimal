// stop: a deployment's runtime ended, by its folder: SIGTERM to the pid in
// its lock's file when the lock is held, waited for until the lock is free;
// never a pid whose lock is free (README.md beside it).
import { readFileSync } from 'bare-fs'
import { join } from 'bare-path'
import os from 'bare-os'
import { LOCK, held, alive } from '../../lock.js'

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
// Until the lock is free, at most ms: whether it is.
async function freed (file, ms) {
  for (const end = Date.now() + ms; held(file);) {
    if (Date.now() >= end) return false
    await sleep(100)
  }
  return true
}
// A signal to a process that may have ended meanwhile.
const signal = (pid, name) => {
  // catch: ended meanwhile: nothing to signal
  try { os.kill(pid, name) } catch {}
}

// -> { pid, how } (how: SIGTERM, or SIGKILL when it did not end in time);
// null when none was running (no lock, or its lock free); throws when it
// did not end.
//   dir    the deployment's folder
//   wait   how long its end is waited for after SIGTERM, in ms (10 s)
export async function stop ({ dir, wait = 10000 }) {
  const file = join(dir, LOCK)
  if (!held(file)) return null
  const pid = Number(readFileSync(file, 'utf8').trim())
  if (!Number.isInteger(pid) || pid <= 0) throw new Error(`its lock is held, its file names no pid: ${file}`)
  signal(pid, 'SIGTERM')
  let how = 'SIGTERM'
  if (!await freed(file, wait)) {
    signal(pid, 'SIGKILL')
    how = 'SIGKILL'
    if (!await freed(file, 5000)) throw new Error(`its runtime did not stop: pid ${pid}, its lock still held`)
  }
  // the lock free is its end; its process may linger a moment: a bounded extra
  for (let i = 0; i < 20 && alive(pid); i++) await sleep(100)
  return { pid, how }
}
