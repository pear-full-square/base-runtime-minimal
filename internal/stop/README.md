# stop

A deployment's runtime ended by its folder: SIGTERM to the live pid its lock names, waited for until the lock is free.

Running means its lock held: the pid in `<dir>/runtime.lock` is trusted
only while the lock is held and the pid alive, never alone. Used by the
package's tests and its deployed test.

## Signature

`stop({ dir, wait })`

- `dir`: the deployment's folder.
- `wait`: how long its end is waited for after SIGTERM, in ms; 10 s by
  default.

## Returns

`{ pid, how }` once its lock is free: `how` is `SIGTERM`, or `SIGKILL`
when it had not ended within `wait`. `null` when none was running: no
lock's file, or its lock free (its pid not signalled), before a live pid
was read.

## Errors

- Its lock held and its file naming no live pid within 2 s: `its lock is
  held, its file names no live pid`, nothing signalled.
- Its lock still held 5 s after SIGKILL: `its runtime did not stop`.

## Design

- **Never a pid not alive**: the lock held, its file may for a moment
  name none, or one not alive: an earlier runtime's that ended without
  its stop (the new one empties the file and writes its own just after
  taking the lock), or cleared as it stops. Read again, every 100 ms,
  at most 2 s, until it names a live pid; none signalled before.
- **Its end, the lock free**: the signal that it ended; the process may
  linger a moment after (a zombie, its end not yet collected), its pid
  checked only as a bounded extra, 2 s.
