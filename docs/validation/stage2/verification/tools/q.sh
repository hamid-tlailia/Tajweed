#!/bin/sh
cd /home/claude/tajweed-exp
D=/home/user/stage2/inv
for i in 2 3 4 5 6 7 8 9 10 11; do
  while [ "$(pgrep -fc '^node node_modules/.bin/tsx /home/user/stage2/tools/inv.mts')" -ge 4 ]; do sleep 10; done
  MAN=$D/c$i.json OUT=$D/o$i.json node_modules/.bin/tsx /home/user/stage2/tools/inv.mts > $D/o$i.log 2>&1 &
  sleep 5
done
wait
echo all-done > $D/done.txt
