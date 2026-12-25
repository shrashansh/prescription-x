#!/bin/bash
# Builds, starts the stand-in services and the app, then drives it in a browser.
cd "$(dirname "$0")/../.."
mkdir -p shots; rm -f shots/sent.log
for f in shots/app.pid shots/mock.pid; do [ -f $f ] && kill $(cat $f) 2>/dev/null; done
npx next build > shots/build.log 2>&1 || { tail -20 shots/build.log; exit 1; }
node test/e2e/mock.mjs > shots/mock.log 2>&1 & echo $! > shots/mock.pid
OPENAI_API_KEY=x ELEVENLABS_API_KEY=x OPENAI_BASE_URL=http://localhost:4010/v1 ELEVENLABS_BASE_URL=http://localhost:4010 NO_PROXY=localhost node node_modules/next/dist/bin/next start -p 3000 > shots/app.log 2>&1 & echo $! > shots/app.pid
trap 'kill $(cat shots/app.pid shots/mock.pid) 2>/dev/null; rm -f shots/*.pid' EXIT
sleep 3; python3 test/e2e/run.py 2>&1 | grep -v "^  " | tail -40
