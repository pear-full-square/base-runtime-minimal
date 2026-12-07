# test/

The tests of base-runtime-minimal, a section per file, each test by its name.

## `run.test.js`

- started on a folder: runtime/start committed, its lock held, its pid alone in it (an earlier one gone); a second refused; stop: runtime/stop committed, the lock free and its pid cleared, the process gone within 5 s
- its lock free, a pid in its file: never signalled, null
- its lock just taken over an earlier pid, its own not yet written: stop reads again and signals the pid written, never the earlier; none alive named in time: throws, nothing signalled
- a failure recorded: a branch of its plane missing, runtime/start failed, committed, why on stderr, exit 1, its lock free
- run in this process, its lock held by another: refused at once, nothing written
