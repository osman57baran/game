#!/bin/sh
# Bütün modelleri son kalitede üretir (≈20 dk). PY: bpy kurulu Python.
cd "$(dirname "$0")"; PY=${PY:-/opt/bpyenv/bin/python}
{ $PY - <<'P'
import re
for f,p in (('sampiyonlar.py',r'@sampiyon\ndef (\w+)'),('cevre.py',r'@kayit\(.*\)\ndef (\w+)'),('yaratiklar.py',r'@kayit\(.*\)\ndef (\w+)')):
    for n in re.findall(p,open(f).read()): print(f,n)
for n in ('er','buyucu','dev','top','kule','kristal','cekirdek'):
    for t in ('mavi','kirmizi'): print('yaratiklar.py',f'{n}_{t}')
P
} | OMP_NUM_THREADS=${T:-2} xargs -P ${P:-3} -L 1 $PY 2>&1 | grep -E 'üçgen|Error'
$PY animasyon.py 2>&1 | grep klip
$PY zemin.py 2>&1 | grep -v Dep
