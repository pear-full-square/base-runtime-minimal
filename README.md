# base-runtime-minimal

The minimal runtime: a host of planes started on a deployed folder, its records in its runtime plane, run and stopped.

A runtime that serves a complete folder: deploy builds it, the runtime
is started on it last, `bare <bundle> <dir>`. Here it hosts the runtime
plane alone: it takes no requests yet. Offered by
`haiccing/base-runtime-minimal`, whose `run.js` calls `run`; its `stop`
ends one by its folder.

## Links

- [internal](internal/)
- [test](test/)

## Folders

```
<dir>/
  .git/                  p2p-git, every layer a branch
  packages/              the deployment's packages, placed by deploy
  runtime/inbox/         the runtime plane's inbox: its folder, .layer.json
  runtime/done/          its done: a record a file, by offset, in buckets
    17965/179655/1796558400123.json
  runtime.lock           the runtime's lock, its pid in it while held (not committed)
```

## Design

- **Running means its lock held**: `runtime.lock`, an operating system's
  lock for the runtime's life (`fs-native-extensions`), its pid in the
  file while it holds it, cleared at its end; a pid alone is never
  trusted, nor one not alive. `held(file)` tries it, `alive(pid)` asks
  the system.
- **Nothing decided at start**: what deploy wrote is what it serves; it
  makes no folder, no branch.
- **Its records**: a command each, `runtime/start`, `runtime/stop`, a
  failure as the step it failed at, in `runtime/done`
  (`base-request-read-only`'s record), committed by a checkpoint.
- **What it may use**: `mycelium-git`, `mycelium-topic-folder`,
  `mycelium-value`, `fs-native-extensions`, `base-request-read-only`
  and Bare's own; none of the `mrepo-base-*` modules.

## Tests

- `brittle-bare test/*.test.js` (Bare installed): a folder made by the test, the runtime started on it as a process; each test by its name in [test/](test/).
