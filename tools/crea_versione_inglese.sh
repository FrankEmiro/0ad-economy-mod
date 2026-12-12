#!/bin/sh
# Genera la versione inglese del mod dal sorgente italiano.
# Uso: sh strumenti/crea_versione_inglese.sh <cartella_di_uscita>   (da mod-0ad/)
OUT="${1:-/tmp/economia_nico_en}"
python3 -I strumenti/traduci.py applica sorgente/economia_nico traduzioni/it-en.json "$OUT" strumenti/patch_en.py || exit 1
python3 -I - "$OUT" <<'PY'
import json, sys
p = sys.argv[1] + '/mod.json'
m = json.load(open(p))
m['label'] = "Economy Mod (version 0.1)"
m['description'] = ("Economy overhaul: denarii, per-unit purses and pay, city storages and prices, merchants and caravans, "
  "workshops and shops, nobles with fiefs, subjects and slaves, a King, offices and laws, morale with faces, "
  "priests with enchanted animals and dragons, hidden bombs, and a single Kingdom window (Alt+R, Alt+E, Alt+U, Alt+P and more).")
json.dump(m, open(p, 'w'), ensure_ascii=False, indent=2)
PY
echo "versione inglese in $OUT"
