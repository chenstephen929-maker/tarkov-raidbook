#!/bin/sh
# Local, CI and remote workspace checks. No network access is needed.
set -eu
cd "$(dirname "$0")/.."
python3 tools/verify.py
node --check public/app.js
node --check public/relief.js
node --check public/tracking.js
node tools/check_tracking.cjs
node --check tools/test_tracking.cjs
node --check tools/atlas/thumbs.cjs
node --check tools/test_maps.cjs
node --check tools/test_relief.cjs
python3 tools/smoke.py

