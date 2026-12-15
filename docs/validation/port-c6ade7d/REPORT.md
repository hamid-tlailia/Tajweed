# Effect of porting Tadabbur c6ade7d + 90cbded (Dec 15)

Branch claude/sync-tadabbur-pin 24564a3 (pushed, no PR, no merge). Pin moved 3135944 -> c6ade7d.

Run: the new worker on every dev recording whose phonetic script has a word ending in fatha + nun
(352 recordings; c6ade7d cannot fire elsewhere), same harness and padding as the stage-1 baseline,
compared with main-79ed7fc-shown-items.json by name. 0 errors.

- Changed: flags in 11 recordings. Pauses, rule sites, emphasis, skipped, fit: identical in all 352.
- Removed: 2 «مددت الحركة» (Maher 35:6 عَدُوًّا, Maher 42:23 حُسۡنًا); 10 "nun of tanween deleted" on مُخۡضَرَّةً (22:63)
  where the reader stopped (6 of them sure).
- Added: 2 not-sure letterFar "ن heard ه" on the same word (muhsin 22:63 original and +quiet). Cause: the item-1 fault
  (letter test runs before the pausal guard), not the port.
- c6ade7d fixes 2 of the 51 tanween-fath «مددت الحركة» A items. Its condition is a phonetic word end of fatha + nun;
  in the other 49 the wasl script assimilates the tanween into the next word (ikhfa/idgham), so no nun is left.
- 90cbded (ASR warm-up): no output change; test:asr and test:speech pass.

Checks: sync check passes; 7 negative cases fail it as they should (edited worker, edited phonetic file, extra file,
missing file, altered patch, bad pin, source ref moved); tsc clean; test harakat, hidden-stop, asr, char-align,
rules-data, regression, speech, attribution, rules, hybrid, findings all pass.
