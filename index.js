// base-runtime-minimal: its documented methods, a directory each (README.md beside each).
//   internal/   the runtime run on a deployed folder; its stop
export { run, DONE_LAYER, INBOX_LAYER } from './internal/run/index.js'
export { stop } from './internal/stop/index.js'
export { LOCK, held, alive } from './lock.js'
