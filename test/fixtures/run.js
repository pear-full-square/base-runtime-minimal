// The runtime as its package's program runs it: bare test/fixtures/run.js <dir>.
import { run } from '../../index.js'

// console: the runtime's own refusal or failure, for the test to read
Bare.exitCode = await run({ dir: Bare.argv[2], printError: line => console.error(line) })
