#!/bin/sh
# Runs the Otto prompt injection evaluation on a local fork of the Aevum testnet,
# against the real tUSD8. No live transactions are made and no funds are needed:
# the fork is a local copy and the agent balance is written into the fork only.
# Usage, from the repo root: sh eval/run.sh
set -e
cd "$(dirname "$0")/../contracts"
forge test --match-contract "InjectionEvalForkTest|InjectionEvalScaleForkTest" --fork-url https://rpc-test.qday.info -vv
