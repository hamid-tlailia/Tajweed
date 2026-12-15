#!/bin/sh
# Resume: remaining Stage 3 invariant chunks (c4,c7,c8-c12) rebalanced round-robin into r0-r3.
cd /home/claude/tajweed-exp
D=/home/user/stage3/inv
for k in 0 1 2 3; do
  MAN=$D/r$k.json OUT=$D/p$k.json node_modules/.bin/tsx /home/user/stage2/tools/inv.mts > $D/p$k.log 2>&1 &
done
wait
echo all-done > $D/done.txt
