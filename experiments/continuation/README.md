# Greyhaven day 4 relay

This directory records one live SubQ Savant trial with a fixed fictional case. The trial used the built-in Chinese text before the final Chinese edits. It covers one decision after the private hearing. It cannot establish the quality of the full story, other routes or later revisions.

Nora wants a wage slip to reach the cashier without disclosing a worker number. The recorded proposal chose the relay `via-0` and cited `J3`. In the simulation, accepting that proposal produced one reply on the morning of day 5.

## Offline verification

Run this command from the game directory with its Node.js dependencies installed.

```sh
node experiments/continuation/probe.mjs --verify
```

The script plays the first three days using local commands. It rebuilds the day 4 request from the original built-in text, skipping optional editorial files. It checks the byte count and SHA-256 digest against [receipt.json](receipt.json), confirms the cited fact exists and checks the two directed relationships needed for the relay. It then plays the recorded choice and checks for the expected reply. Waiting instead must produce no such reply.

Success prints a JSON summary with `mode` set to `offline` and `receivedReply` set to `true`. A mismatch exits with an error. Verification needs no credentials, network access, player saves or prior output folder. Running without flags only prints the request size, digest, route and day.

The receipt contains service metadata, local validation flags and the selected game action. The name in the action label belongs to a fictional resident. The receipt omits credentials, account identifiers, the request body and the raw answer. The offline check cannot prove a remote call took place, authenticate the reported usage or assess the wording of the original answer.

The separate `--send` mode requests a new live generation and may incur charges. It is unnecessary for verification. The script rejects combined modes.
