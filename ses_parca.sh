#!/bin/bash
# Bulut (GitHub Actions) seslendirme: bash ses_parca.sh <metin.txt> <i> <n> <dil> <ses> [telaffuz.json]
# Metni boş satırlardan paragraflara böler, i. dilimi (sıra % n == i) üretir. Her paragraf 3 deneme, whisper ile eksik+fazla kelime kontrolü, nefes %75 kısılır. 9 Ara: fark>ESIK (en 8, tr 28) ise YAZILMAZ (eskiden fark=53 bile kabul ediliyordu: CoD p043 talimat okudu). 10 Ara: her dil (es pt fr de = tr eşikleri 9/28), whisper boş dönerse iş DURUR (eskiden fark=kelime sayısı sanılıyordu). Her sese kelime zamanı (pNNN.csv) da yazılır: cümle düzeyi eşleme (plan_olcekle.cjs) için.
# SES STANDARDI (oyun_hikaye/SES_STANDARDI.md) ile birebir aynı ayarlar. Çıktı: cikti/pNN.wav + pNN.txt + rapor.txt
set -u; M=$1; i=$2; n=$3; dil=$4; ses=$5; TLF=${6:-}
W=${WHISPER_BIN:-whisper-cli}; MODEL=${WHISPER_MODEL:-ggml-large-v3-turbo-q5_0.bin}; export FFMPEG=ffmpeg
mkdir -p cikti is_t; cd is_t
node -e "require('fs').readFileSync(process.argv[1],'utf8').split(/\n\s*\n/).map(s=>s.trim()).filter(Boolean).forEach((p,k)=>{if(k%$n==$i)require('fs').writeFileSync('p'+String(k+1).padStart(3,'0')+'.txt',p)})" "../$M"
[ "$dil" != en ] && export DIL=$dil; [ -n "$TLF" ] && export TELAFFUZ="../$TLF"
eksik(){ ffmpeg -loglevel error -y -i "$2" -ar 16000 -ac 1 k16.wav; $W -m $MODEL -l $dil -nt -np -f k16.wav 2>w_hata.txt > k.txt; [ -s k.txt ] || { echo "WHISPER BOŞ: $(tail -2 w_hata.txt)" >> ../cikti/rapor.txt; echo BOS; return; }
 node -e "const fs=require('fs');const n=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('tr').replace(/í/g,'i').replace(/lusiya/g,'lucia').replace(/[^a-zçğıöşü0-9' ]/gi,' ').split(/\s+/).filter(Boolean);const a=n(fs.readFileSync('$1','utf8')),b=n(fs.readFileSync('k.txt','utf8'));const say={};b.forEach(w=>say[w]=(say[w]||0)+1);let e=0;a.forEach(w=>{if(say[w])say[w]--;else e++});for(const v of Object.values(say))e+=v;console.log(e)"; }
for f in p*.txt; do [ -f "$f" ] || continue; b=${f%.txt}; best=999; out=live_$( [ "$dil" = tr ] && echo tr_)$ses.wav
 for d in 1 2 3; do rm -f $out; METIN=$f timeout 180 node ../live.cjs $ses >/dev/null 2>&1
  [ -f $out ] || { echo "$b hata $d"; sleep 20; continue; }; e=$(eksik $f $out); [ "$e" = BOS ] && { echo "WHISPER BOŞ, makine durdu"; break 2; }; echo "$b deneme $d fark=$e"
  [ "$e" -lt "$best" ] && { best=$e; cp $out iyi.wav; }; [ "$e" -le $([ "$dil" != en ] && echo 9 || echo 0) ] && break; done
 [ -f iyi.wav ] && [ $best -le ${ESIK:-$([ "$dil" != en ] && echo 28 || echo 8)} ] && { ffmpeg -loglevel error -y -i iyi.wav -af "agate=threshold=0.012:ratio=4:range=0.1:attack=3:release=150:knee=2" -ar 24000 -ac 1 "../cikti/$b.wav"; cp $f "../cikti/$b.txt"; ffmpeg -loglevel error -y -i "../cikti/$b.wav" -ar 16000 -ac 1 z16.wav; $W -m $MODEL -l $dil -ml 1 -sow -ocsv -of "../cikti/$b" -np -f z16.wav >/dev/null 2>&1; rm iyi.wav; echo "$b TAMAM fark=$best" | tee -a ../cikti/rapor.txt; } || echo "$b BAŞARISIZ" | tee -a ../cikti/rapor.txt
done
