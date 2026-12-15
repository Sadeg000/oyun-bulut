#!/bin/bash
# Yerel yardımcı (gönderdikten sonra PC kapanabilir; iş bulutta sürer):
#  bash bulut.sh ses <ad> <metin.txt> <dil> <ses> [telaffuz.json] [dilim=5] → şifrele, gönder, başlat
#  bash bulut.sh izlet <ad> <url> <istem.txt> <parcalar.txt>        → parcalar.txt: her satır "bas_sn bit_sn"
#  bash bulut.sh al <run_id> <cikis_klasoru>                        → sonuçları indir, çöz, birleştir
#  bash bulut.sh durum                                              → son çalışmalar
O="$PWD"; set -e; cd "$(dirname "$0")"; GH="/c/Program Files/GitHub CLI/gh.exe"; export SIFRE=$(cat ../bulut_sifre.txt)
gonder(){ git add -A; git commit -qm "is: $1"; git push -q; }
sifrele(){ tar cz -C "$1" . | openssl enc -aes-256-cbc -pbkdf2 -pass env:SIFRE -out "is/$2.enc"; rm -rf "$1"; }
case $1 in
 ses) T=$(mktemp -d); cp "$3" $T/metin.txt; [ -n "${6:-}" ] && cp "$6" $T/telaffuz.json; sifrele $T $2; gonder $2
  "$GH" workflow run ses.yml -f ad=$2 -f dil=$4 -f ses=$5 -f dilim=${7:-5}
  # 15 Ara gece: HEDEF (ses klasörü) verilirse kayda yaz → oyun_hikaye/araclar/bulut_topla.cjs kendisi toplar (SIRA = hedef paragraf numaraları, boşsa 1..n)
  [ -n "${HEDEF:-}" ] && printf "%s\t%s\t%s\t%s\t%s\t%s\t%s\n" "$2" "$4" "$5" "$(cygpath -m "$3")" "$(cygpath -m "$HEDEF")" "${SIRA:-}" "${6:+$(cygpath -m "$6")}" >> "/c/Users/USER/Desktop/Claude/Notlar ve arastirmalar/youtube_tarama/oyun_hikaye/bulut_kayit.tsv" || true;;
 izlet) T=$(mktemp -d); cp "$4" $T/istem.txt; cp "$5" $T/parcalar.txt; sifrele $T $2; gonder $2
  "$GH" workflow run izlet.yml -f ad=$2 -f url="$3" -f model=${6:-gemini-3.8-flash} -f dilim=${7:-11};;
 al) case "$3" in /*|?:*) ;; *) set -- "$1" "$2" "$O/$3";; esac; set -- "$1" "$2" "$(cygpath -m "$3")" ; T=$(mktemp -d); "$GH" run download $2 -D $T; mkdir -p "$3"
  for f in $T/*/sonuc.enc; do openssl enc -d -aes-256-cbc -pbkdf2 -pass env:SIFRE -in $f | tar xz -C "$3" --strip-components=1; done; rm -rf $T; ls "$3" | wc -l;;
 durum) "$GH" run list -L 10;;
esac
