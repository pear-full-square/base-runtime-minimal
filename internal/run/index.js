// run: the minimal runtime on a deployed folder: its lock taken, its planes
// opened (the runtime plane), its start recorded and committed; held up
// until SIGTERM or SIGINT, then its stop recorded and committed, its lock
// released (README.md beside it). Nothing decided, nothing written as
// setup: what deploy wrote is what it serves.
import fs, { openSync, closeSync, ftruncateSync, writeSync, readFileSync, existsSync } from 'bare-fs'
import { join } from 'bare-path'
import os from 'bare-os'
import Signal from 'bare-signals'
import hrtime from 'bare-hrtime'
import fsx from 'fs-native-extensions'
import { p2pgitBackend, openRepo, writer } from 'mycelium-git'
import { stream, placeOf, isOffset } from 'mycelium-topic-folder'
import { json } from 'mycelium-value'
import { requestRecord } from 'base-request-read-only'
import { LOCK } from '../../lock.js'

// The runtime plane: its layers, each a branch, each its folder.
export const INBOX_LAYER = 'runtime/inbox'
export const DONE_LAYER = 'runtime/done'
const AUTHOR = { name: 'base-runtime-minimal', email: 'base-runtime-minimal@localhost' }
const SIGNALS = ['SIGTERM', 'SIGINT']

// The done folder's records committed: every record after the branch's
// last, one commit (a checkpoint), each at its bucketed path as on disk.
// -> the offsets committed
export async function checkpoint (dir, done) {
  const backend = p2pgitBackend(join(dir, '.git'), { fs })
  const depth = done.buckets.map(() => '*').join('/')
  const names = (await openRepo(backend).select(`/${DONE_LAYER}/${depth}/*`)).map(([p]) => p.slice(p.lastIndexOf('/') + 1).replace(/\.json$/, '')).filter(isOffset)
  const last = names.length ? Math.max(...names.map(Number)) : null
  const fresh = done.list({ after: last, ascending: true })
  if (!fresh.length) return []
  const c = await writer(backend).change(DONE_LAYER)
  for (const o of fresh) await c.put(`/${placeOf(o, done.buckets)}.json`, readFileSync(done.fileOf(o)))
  await c.commit(`${DONE_LAYER}: ${fresh.length === 1 ? fresh[0] : `${fresh[0]} to ${fresh.at(-1)} (${fresh.length})`}\n`, { author: AUTHOR, time: Date.now() })
  return fresh
}

// Its planes opened: the repository there, each layer a branch, each its
// folder; the runtime makes none of them. -> the done folder, a stream
async function planes (dir) {
  if (!existsSync(join(dir, '.git'))) throw new Error(`no repository: ${dir}/.git is not there`)
  const branches = (await p2pgitBackend(join(dir, '.git'), { fs }).listBranches()).map(([b]) => b)
  for (const l of [INBOX_LAYER, DONE_LAYER]) {
    if (!branches.includes(l)) throw new Error(`no ${l} branch in ${dir}/.git`)
    if (!existsSync(join(dir, l))) throw new Error(`no ${l} folder: ${join(dir, l)}/ is not there`)
  }
  return stream(join(dir, DONE_LAYER), json)
}

// The minimal runtime on a deployed folder, until it is stopped. -> its exit
// code: 0 stopped, 1 refused (its lock held) or failed.
//   dir          the deployment's folder, absolute
//   printError   a line of standard error: a refusal, a failure
export async function run ({ dir, printError = () => {} }) {
  const file = join(dir, LOCK)
  const fd = openSync(file, 'a+')
  if (!fsx.tryLock(fd)) {
    closeSync(fd)
    printError('runtime already running')
    return 1
  }
  const pid = os.pid()
  // the lock's file says whose it is: emptied first, so an earlier
  // runtime's pid is never read with the lock held, then its own written
  // (through the locked descriptor, appending: at the start)
  ftruncateSync(fd, 0)
  writeSync(fd, `${pid}\n`)
  // held up while it runs: its signals' handles, referenced (Bare's process
  // module leaves its own unreferenced)
  const signals = SIGNALS.map(name => new Signal(name))
  const stopped = new Promise(resolve => { for (const [i, s] of signals.entries()) s.on('signal', () => resolve(SIGNALS[i])).start() })
  const release = async () => {
    await Promise.all(signals.map(s => s.close()))
    // its pid cleared, then the lock released: no pid left for a later stop
    ftruncateSync(fd, 0)
    closeSync(fd)
  }
  let done = null
  let at = 'runtime/start'
  // a record of its own, written into the done folder, its offset the
  // stream's; its line, what it says
  const record = (command, status, message, began) => done.create(offset => requestRecord({
    command,
    offset,
    status,
    message,
    // time: how long the step took, by the monotonic clock
    ms: Number((hrtime.bigint() - began) / 1000000n),
    log: [{ time: new Date().toISOString(), level: status === 'done' ? 'info' : 'error', event: command.replace('/', '.'), line: message }]
  }))
  // time: a step's start, by the monotonic clock
  let began = hrtime.bigint()
  try {
    done = await planes(dir)
    record('runtime/start', 'done', `Started, pid ${pid}.`, began)
    await checkpoint(dir, done)
    const signal = await stopped
    at = 'runtime/stop'
    // time: the stop's start, by the monotonic clock
    began = hrtime.bigint()
    record('runtime/stop', 'done', `Stopped, on ${signal}, pid ${pid}.`, began)
    await checkpoint(dir, done)
    await release()
    return 0
  } catch (err) {
    const why = `Failed at ${at}: ${err.message}`
    // its record, where its done folder is (the runtime makes none)
    const folder = done ?? (existsSync(join(dir, DONE_LAYER)) ? stream(join(dir, DONE_LAYER), json) : null)
    if (folder) {
      done = folder
      record(at, 'failed', why, began)
      // catch: the checkpoint tried; what stops it is said with the failure
      try { await checkpoint(dir, done) } catch (e) { printError(`its record not committed: ${e.message}`) }
    }
    printError(why)
    await release()
    return 1
  }
}
