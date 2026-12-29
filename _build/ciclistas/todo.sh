set -e
python3 bici.py 01; python3 exporta.py b
for s in h m; do python3 -I cuerpo.py $s >/dev/null; python3 jinete.py $s | tail -1; python3 exporta.py $s; done
python3 exporta.py une
