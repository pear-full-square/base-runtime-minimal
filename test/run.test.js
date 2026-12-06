// The minimal runtime on a folder made here (the runtime plane's folders,
// .git and its two branches: the runtime makes none), started as a process,
// as its package's program starts it; stopped by stop. Each case a folder
// of its own, removed after, nothing left running.
import test from 'brittle'
import fs, { mkdtempSync, mkdirSync, rmSync, writeFileSync, readFileSync, existsSync } from 'bare-fs'
import { join } from 'bare-path'
import os from 'bare-os'
import { spawn } from 'bare-subprocess'
import { p2pgitBackend, openRepo, writer } from 'mycelium-git'
import { run, stop, held, alive, LOCK, DONE_LAYER, INBOX_LAYER } from '../index.js'

const FIXTURE = new URL('./fixtures/run.js', import.meta.url).pathname
const author = { name: 'test', email: 'test@localhost' }
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

// A deployed folder as deploy leaves it: the plane's folders, each its
// .layer.json, and the repository, each layer a branch, committed.
async function folder ({ without = null } = {}) {
  const dir = mkdtempSync(join(os.tmpdir(), 'runtime-minimal-'))
  mkdirSync(join(dir, '.git'))
  const backend = p2pgitBackend(join(dir, '.git'), { fs })
  await backend.init()
  const w = writer(backend)
  for (const l of [INBOX_LAYER, DONE_LAYER]) {
    mkdirSync(join(dir, l), { recursive: true })
    const config = JSON.stringify({ mode: 'non-atomic', description: `The runtime plane's ${l}.` }) + '\n'
    writeFileSync(join(dir, l, '.layer.json'), config)
    if (l === without) continue
    await w.createLayer(l, `Create ${l}`, { author })
    const c = await w.change(l)
    await c.put('/.layer.json', config)
    await c.commit(`Unpacked: ${l}`, { author })
  }
  return dir
}

// The records committed on runtime/done, oldest first: [value...].
async function committed (dir) {
  const repo = openRepo(p2pgitBackend(join(dir, '.git'), { fs }))
  const found = (await repo.select(`/${DONE_LAYER}/*/*/*`)).map(([p]) => p).sort()
  const out = []
  for (const p of found) out.push(JSON.parse((await repo.read(p)).toString()))
  return out
}

// The runtime started as a process: its exit, what it said on stderr.
function started (dir) {
  const child = spawn(os.execPath(), [FIXTURE, dir], { stdio: ['ignore', 'pipe', 'pipe'] })
  let err = ''
  child.stderr.on('data', d => { err += d })
  child.stdout.on('data', () => {})
  const exited = new Promise(resolve => child.on('exit', code => resolve(code)))
  return { child, exited, err: () => err }
}

// Until a record of the command is committed, at most 10 s.
async function until (dir, command) {
  for (let i = 0; i < 100; i++) {
    const r = (await committed(dir)).find(x => x.value.command === command)
    if (r) return r
    await sleep(100)
  }
  return null
}

test('started on a folder: runtime/start committed, its lock held, its pid in it; a second refused; stop: runtime/stop committed, the lock free, the process gone within 5 s', { timeout: 60000 }, async (t) => {
  const dir = await folder()
  const one = started(dir)
  try {
    const start = await until(dir, 'runtime/start')
    t.ok(start, 'runtime/start committed on runtime/done')
    t.is(start?.value.returned.status, 'done', 'done')
    t.is(start?.value.returned.message, `Started, pid ${one.child.pid}.`, 'its message: Started, pid <pid>.')
    t.alike(start?.value.form, { protocol: 'runtime', action: 'start', uri: ['main', '.'], args: [], flags: {} }, 'its form: runtime/start, at the deployment')
    t.is(start?.headers.valueType, 'haiccing/base-request-read-only/request', 'the request record')
    t.ok(held(join(dir, LOCK)), 'its lock held')
    t.is(readFileSync(join(dir, LOCK), 'utf8').trim(), String(one.child.pid), 'its pid in the lock\'s file')

    const two = started(dir)
    t.is(await two.exited, 1, 'a second runtime on the folder: exit 1')
    t.is(two.err().trim(), 'runtime already running', 'refused: runtime already running')
    t.is((await committed(dir)).filter(r => r.value.command === 'runtime/start').length, 1, 'nothing recorded by it')

    const began = Date.now()
    const s = await stop({ dir })
    t.alike(s, { pid: one.child.pid, how: 'SIGTERM' }, 'stop: its pid, by SIGTERM')
    t.is(await one.exited, 0, 'the runtime: exit 0')
    t.ok(Date.now() - began < 5000, 'the process gone within 5 s')
    t.absent(alive(one.child.pid), 'not alive')
    t.absent(held(join(dir, LOCK)), 'the lock free')
    const after = await committed(dir)
    t.alike(after.map(r => r.value.command), ['runtime/start', 'runtime/stop'], 'runtime/stop committed after runtime/start')
    t.ok(/^Stopped, on SIGTERM/.test(after[1].value.returned.message), `its message: ${after[1].value.returned.message}`)
    const o = String(after[1].offset).padStart(13, '0')
    t.ok(existsSync(join(dir, DONE_LAYER, o.slice(0, 5), o.slice(0, 6), `${o}.json`)), 'in its folder too, at its bucketed path')
    t.is(await stop({ dir }), null, 'stopped again: none running, null')
  } finally {
    if (alive(one.child.pid)) one.child.kill('SIGKILL')
    rmSync(dir, { recursive: true, force: true })
  }
})

test('its lock free, a pid in its file: never signalled, null', { timeout: 30000 }, async (t) => {
  const dir = await folder()
  const other = spawn('sleep', ['30'], { stdio: 'ignore' })
  try {
    writeFileSync(join(dir, LOCK), `${other.pid}\n`)
    t.is(await stop({ dir }), null, 'null: none running')
    t.ok(alive(other.pid), 'the process named there: left alone')
    t.is(await stop({ dir: join(dir, 'nowhere') }), null, 'no lock\'s file: null')
  } finally {
    other.kill('SIGKILL')
    rmSync(dir, { recursive: true, force: true })
  }
})

test('a failure recorded: a branch of its plane missing, runtime/start failed, committed, why on stderr, exit 1, its lock free', { timeout: 30000 }, async (t) => {
  const dir = await folder({ without: INBOX_LAYER })
  const one = started(dir)
  try {
    t.is(await one.exited, 1, 'exit 1')
    t.ok(one.err().includes(`Failed at runtime/start: no ${INBOX_LAYER} branch in ${dir}/.git`), `why on stderr: ${one.err().trim()}`)
    const records = await committed(dir)
    t.alike(records.map(r => [r.value.command, r.value.returned.status]), [['runtime/start', 'failed']], 'its record: runtime/start, failed, committed')
    t.ok(records[0]?.value.returned.message.includes(`no ${INBOX_LAYER} branch`), 'its message, why')
    t.is(records[0]?.value.processing.log[0]?.level, 'error', 'logged at error')
    t.absent(held(join(dir, LOCK)), 'its lock free')
  } finally {
    if (alive(one.child.pid)) one.child.kill('SIGKILL')
    rmSync(dir, { recursive: true, force: true })
  }
})

test('run in this process, its lock held by another: refused at once, nothing written', async (t) => {
  const dir = await folder()
  const one = started(dir)
  try {
    t.ok(await until(dir, 'runtime/start'), 'one running')
    const said = []
    t.is(await run({ dir, printError: l => said.push(l) }), 1, 'refused: 1')
    t.alike(said, ['runtime already running'], 'said why')
  } finally {
    await stop({ dir })
    if (alive(one.child.pid)) one.child.kill('SIGKILL')
    rmSync(dir, { recursive: true, force: true })
  }
})
