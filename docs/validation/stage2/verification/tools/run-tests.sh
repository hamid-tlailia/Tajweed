#!/bin/bash
# usage: run-tests.sh <worktree> <outdir>
WT=$1; OUT=$2; mkdir -p $OUT; cd $WT
for s in $(node -e 'const p=require("./package.json");console.log(Object.keys(p.scripts).filter(k=>k.startsWith("test:")).join(" "))'); do
  start=$(date +%s)
  timeout 900 npm run -s $s > $OUT/$s.log 2>&1; rc=$?
  echo "$s rc=$rc secs=$(( $(date +%s)-start ))" | tee -a $OUT/summary.txt
done
