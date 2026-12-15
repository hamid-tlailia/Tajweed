#!/bin/bash
# usage: run-tests-long.sh <worktree> <outdir>  (as run-tests.sh; test:gap-context gets 40 min)
WT=$1; OUT=$2; mkdir -p $OUT; cd $WT
for s in $(node -e 'const p=require("./package.json");console.log(Object.keys(p.scripts).filter(k=>k.startsWith("test:")).join(" "))'); do
  start=$(date +%s); lim=900; [ "$s" = "test:gap-context" ] && lim=2400
  timeout $lim npm run -s $s > $OUT/$s.log 2>&1; rc=$?
  echo "$s rc=$rc secs=$(( $(date +%s)-start ))" | tee -a $OUT/summary.txt
done
