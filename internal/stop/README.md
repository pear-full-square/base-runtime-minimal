# stop

A deployment's runtime ended by its folder: SIGTERM to the pid its lock's file names, waited for until the lock is free.

Running means its lock held: the pid in `<dir>/runtime.lock` is trusted
only while the lock is held, never alone. Used by the package's tests and
its deployed test.

## Signature

`stop({ dir, wait })`

- `dir`: the deployment's folder.
- `wait`: how long its end is waited for after SIGTERM, in ms; 10 s by
  default.

## Returns

`{ pid, how }` once its lock is free: `how` is `SIGTERM`, or `SIGKILL`
when it had not ended within `wait`. `null` when none was running: no
lock's file, or its lock free (its pid not signalled).

## Errors

- Its lock held and its file naming no pid.
- Its lock still held 5 s after SIGKILL: `its runtime did not stop`.

## Design

- **Its end, the lock free**: the signal that it ended; the process may
  linger a moment after (a zombie, its end not yet collected), its pid
  checked only as a bounded extra, 2 s.
