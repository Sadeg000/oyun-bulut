// YouTube linkini Gemini API'ye verir (YouTube URL özelliği: önizlemede ücretsiz — faturayla doğrula).
// Kullanım: node yt_gemini.cjs <youtube_url> <prompt_dosyası> <çıktı_dosyası> [model] [baslangic_sn] [bitis_sn]
const fs = require('fs'), path = require('path');
// Varsayılan: ücretsiz katman anahtarı (faturasız proje). Faturalı anahtar için GEMINI_ANAHTAR=gemini_key.txt
// 4 Ara: KEYS (tüm ücretsiz anahtarlar, satır satır) verilirse bir anahtarın tüm modelleri biterse sıradakine geçer.
const ANAHTARLAR = (process.env.KEYS || '').split(String.fromCharCode(10)).map((s) => s.trim()).filter(Boolean);
let KEY = process.env.GEMINI_KEY || fs.readFileSync(path.join(__dirname, '..', process.env.GEMINI_ANAHTAR || 'gemini_key_ucretsiz.txt'), 'utf8').trim();
let [url, promptDosya, cikti, model = 'gemini-3.8-flash', bas, bit] = process.argv.slice(2);
if (!url || !promptDosya || !cikti) { console.error('kullanım: node yt_gemini.cjs <url> <prompt> <çıktı> [model] [bas_sn] [bit_sn]'); process.exit(1); }
const prompt = fs.readFileSync(promptDosya, 'utf8');
const video = { fileData: { fileUri: url } };
if (bas || bit) video.videoMetadata = { ...(bas ? { startOffset: `${bas}s` } : {}), ...(bit ? { endOffset: `${bit}s` } : {}) };
const govde = {
  contents: [{ role: 'user', parts: [video, { text: prompt }] }],
  generationConfig: { maxOutputTokens: 65536, mediaResolution: 'MEDIA_RESOLUTION_LOW' },
};
(async () => {
  const t0 = Date.now();
  let r, j;
  // 503 (yoğunluk) / 429 (kota) / 500 → önce sıradaki modele geç (3 Ara: tek modelde 1 saat beklemek işi kilitliyordu);
  // liste bitince 2 dk bekle, en fazla 30 deneme. Günlük kotası biten model listeden çıkar.
  const MODELLER = [model, ...['gemini-3.8-flash', 'gemini-3.7-flash', 'gemini-3.6-flash', 'gemini-3.5-flash', 'gemini-3-flash-preview'].filter((m) => m !== model)];
  let SIRA = [...MODELLER], ak = Math.max(0, ANAHTARLAR.indexOf(KEY)), denenen = 1;
  for (let d = 1, i = 0; d <= 60; d++) {
    if (!SIRA.length) { if (denenen >= ANAHTARLAR.length) break; ak = (ak + 1) % ANAHTARLAR.length; KEY = ANAHTARLAR[ak]; denenen++; SIRA = [...MODELLER]; i = 0; console.error(`anahtar değişti (${denenen}/${ANAHTARLAR.length})`); }
    model = SIRA[i % SIRA.length];
    r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': KEY }, body: JSON.stringify(govde),
    });
    j = await r.json().catch(() => ({}));
    if (![400, 404, 429, 500, 503].includes(r.status)) break;
    const msg = j.error?.message || '';
    if ([400, 404].includes(r.status) || (r.status === 429 && /PerDay/.test(JSON.stringify(j)))) { SIRA.splice(i % SIRA.length, 1); console.error(`${model} kota/yok → listeden çıktı`); continue; }
    i++; const tur = i % SIRA.length === 0;
    console.error(`deneme ${d}: ${model} ${r.status} ${msg.slice(0, 100)} → ${tur ? '2 dk bekle' : 'sıradaki model'}`);
    if (tur) await new Promise((s) => setTimeout(s, 120000));
  }
  const sn = ((Date.now() - t0) / 1000).toFixed(0);
  if (!r.ok) { console.error('HATA', r.status, JSON.stringify(j).slice(0, 1500)); process.exit(2); }
  const metin = (j.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
  fs.mkdirSync(path.dirname(cikti), { recursive: true });
  fs.writeFileSync(cikti, metin);
  const u = j.usageMetadata || {};
  const kayit = `${new Date().toISOString()}\t${model}\t${url}\t${bas || ''}-${bit || ''}\tgirdi=${u.promptTokenCount}\tçıktı=${u.candidatesTokenCount}\tdüşünme=${u.thoughtsTokenCount || 0}\tbitiş=${j.candidates?.[0]?.finishReason}\t${sn}sn\n`;
  fs.appendFileSync(path.join(__dirname, 'kullanim_log.tsv'), kayit);
  console.log(kayit.trim());
  console.log('detay:', JSON.stringify(u.promptTokensDetails || []));
})();
