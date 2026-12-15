#!/bin/sh
# Stage 3 repeat of the Stage 2 structural safety-invariant run (same tool, same manifests, new commit).
cd /home/claude/tajweed-exp
D=/home/user/stage3/inv
for i in 0 1 2 3 4 5 6 7 8 9 10 11 12; do
  while [ "$(pgrep -fc 'tsx /home/user/stage2/tools/inv.mts')" -ge 4 ]; do sleep 10; done
  MAN=$D/c$i.json OUT=$D/o$i.json node_modules/.bin/tsx /home/user/stage2/tools/inv.mts > $D/o$i.log 2>&1 &
  sleep 5
done
wait
echo all-done > $D/done.txt
