#!/bin/bash
# usage: dl.sh LIST OUTROOT ; downloads each URL into OUTROOT/<reciter>/<src>.mp3, 4 at a time
LIST=$1; OUT=$2
cut -f1-3 "$LIST" | xargs -P4 -L1 bash -c 'mkdir -p "'"$OUT"'/$1"; f="'"$OUT"'/$1/$0.mp3"; [ -s "$f" ] || curl -sS --fail --retry 4 --max-time 60 -o "$f" "$2" || echo "FAIL $0 $2"'
