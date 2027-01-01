#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
node studio/build.mjs
node scripts/build-worker.mjs
node scripts/validate-artifact.mjs
