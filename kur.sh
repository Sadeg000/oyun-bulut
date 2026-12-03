#!/bin/bash
# TEK SEFERLİK KURULUM (kullanıcı çalıştırır): herkese açık oyun-bulut deposu + gizli kasa (SIFRE, GEMINI_KEYS)
# Anahtarlar ekrana basılmaz; doğrudan GitHub'ın şifreli kasasına gider.
set -e; cd "$(dirname "$0")"; A=/c/Users/USER/Desktop/Claude/Araclar; GH="/c/Program Files/GitHub CLI/gh.exe"
[ -f ../bulut_sifre.txt ] || openssl rand -hex 32 > ../bulut_sifre.txt
printf '*.txt\nkullanim_log.tsv\n' > .gitignore
[ -d .git ] || git init -q -b main
git add -A; git commit -qm "oyun bulut hattı: ses + izlet" || true
"$GH" repo view oyun-bulut >/dev/null 2>&1 || "$GH" repo create oyun-bulut --public --source . --push
"$GH" secret set SIFRE < ../bulut_sifre.txt
for f in $A/gemini_key_izlet*.txt $A/gemini_key_ucretsiz.txt $A/gemini_key_ucretsiz2.txt; do tr -d '\r\n ' < $f; echo; done | grep . | "$GH" secret set GEMINI_KEYS
echo "anahtar sayısı: $(ls $A/gemini_key_izlet*.txt | wc -l) izlet + 2 ücretsiz"
"$GH" secret list
echo "KURULUM TAMAM"
