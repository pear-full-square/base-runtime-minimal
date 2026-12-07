// A stand-in holding the runtime's lock in the window stop guards: bare
// test/fixtures/late.js <dir> <ms>. It takes the lock, says so on stdout,
// and leaves its file as it is (an earlier pid in it) for ms, then writes
// its own pid; held until SIGTERM or SIGINT, then its lock released.
import { openSync, closeSync, ftruncateSync, writeSync } from 'bare-fs'
import { join } from 'bare-path'
import os from 'bare-os'
import Signal from 'bare-signals'
import fsx from 'fs-native-extensions'
import { LOCK } from '../../lock.js'

const [dir, ms] = Bare.argv.slice(2)
const fd = openSync(join(dir, LOCK), 'a+')
if (!fsx.tryLock(fd)) Bare.exit(1)
// console: the lock taken, for the test to read
console.log('taken')
const late = setTimeout(() => { ftruncateSync(fd, 0); writeSync(fd, `${os.pid()}\n`) }, Number(ms))
const signals = ['SIGTERM', 'SIGINT'].map(n => new Signal(n))
await new Promise(resolve => { for (const s of signals) s.on('signal', resolve).start() })
clearTimeout(late)
await Promise.all(signals.map(s => s.close()))
closeSync(fd)
