# test/

The tests of base-runtime-minimal, a section per file, each test by its name.

## `run.test.js`

- started on a folder: runtime/start committed, its lock held, its pid in it; a second refused; stop: runtime/stop committed, the lock free, the process gone within 5 s
- its lock free, a pid in its file: never signalled, null
- a failure recorded: a branch of its plane missing, runtime/start failed, committed, why on stderr, exit 1, its lock free
- run in this process, its lock held by another: refused at once, nothing written
