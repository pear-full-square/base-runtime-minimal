# run

The minimal runtime on a deployed folder: its lock taken, its plane opened, its start and stop recorded and committed.

Its package's program, `run.js`, calls it with the deployment's folder,
`bare <bundle> <dir>`, and exits with what it returns. Nothing decided,
nothing written as setup: it serves what deploy wrote.

## Signature

`run({ dir, printError })`

- `dir`: the deployment's folder, absolute.
- `printError`: a line of standard error: a refusal, a failure.

## Returns

Once stopped, its exit code: `0` stopped on SIGTERM or SIGINT; `1`
refused or failed.

## Errors

None thrown: a refusal or a failure is said on `printError` and
returns `1`.

- **Its lock held**: `runtime already running`, nothing else done.
- **A failure after the lock** (no repository, no `runtime/inbox` or
  `runtime/done` branch or folder, a commit refused): its record, the
  step it failed at (`runtime/start`, `runtime/stop`), `failed`, its
  message why; a checkpoint tried; its lock released.

## Design

- **Running means its lock held**: an operating system's lock on
  `<dir>/runtime.lock`, held for its life, its pid written in the file;
  a second runtime on the folder refuses to start. The file emptied as
  the lock is taken, before its pid is written, and emptied again before
  it is released: no earlier pid is read with its lock held, none left
  after.
- **Held up while it runs** by its signals' handles, SIGTERM and SIGINT,
  referenced: Bare's process module leaves its own unreferenced, so
  without them the process would end when its top level ends.
- **Its planes**: the runtime plane only, `runtime/inbox` and
  `runtime/done`, each a branch and its folder, made by deploy; the
  runtime makes none, a missing one its failure.
- **Its records**: `runtime/start` (`Started, pid <pid>.`) and
  `runtime/stop`, a record each in `runtime/done`'s folder
  (`base-request-read-only`'s record, its offset the stream's), then a
  checkpoint: every record after the branch's last committed, one
  commit, at its bucketed path as on disk (`mycelium-topic-folder`),
  the deploy's last records with them.
- **The one writer of the repository** while it runs: no socket, no
  hooks, no service, no protocols loaded, one storage (p2p-git in
  `<dir>/.git`).

## Also exported

- `INBOX_LAYER`, `DONE_LAYER`: the runtime plane's layers, `runtime/inbox`,
  `runtime/done`.
