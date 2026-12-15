#!/bin/bash
# Runs tools/run.mts on each existing row chunk, 4 at a time. Read-only on the recordings.
cd /home/user/main-79ed7fc
ls /home/user/stage2/inv/c*.json | xargs -P4 -I{} bash -c 'b=$(basename {} .json); ROWS={} OUT=/home/user/stage1/out/$b.json npx tsx /home/user/stage1/tools/run.mts > /home/user/stage1/out/$b.log 2>&1'
echo finished > /home/user/stage1/out/done.txt
