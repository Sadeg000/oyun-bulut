// node live.cjs <ses> [model]  → live_<ses>.wav  (Gemini Live, metni birebir okutur)
const fs=require('fs'),{execFileSync}=require('child_process');
const KEY=process.env.GEMINI_KEY||fs.readFileSync('C:/Users/USER/Desktop/Claude/Araclar/'+(process.env.ANAHTAR||'gemini_key_ucretsiz2.txt'),'utf8').trim();
const ses=process.argv[2],model=process.argv[3]||'gemini-4-live';
let metin=fs.readFileSync(process.env.METIN||'metin.txt','utf8');
// özel isim okunuşu: TELAFFUZ=<oyun>/telaffuz.json → isimleri TTS yazımıyla değiştir
if(process.env.TELAFFUZ){const t=JSON.parse(fs.readFileSync(process.env.TELAFFUZ,'utf8'));for(const [k,v] of Object.entries(t))if(!k.startsWith('_'))metin=metin.split(k).join(v)}
const ws=new WebSocket('wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key='+KEY);
const parca=[];let t=setTimeout(()=>{console.log('ZAMAN AŞIMI');ws.close()},180000);
ws.onopen=()=>ws.send(JSON.stringify({setup:{model:'models/'+model,generationConfig:{responseModalities:['AUDIO'],speechConfig:{voiceConfig:{prebuiltVoiceConfig:{voiceName:ses}}}},
 systemInstruction:{parts:[{text:process.env.DIL==='tr'?"Sen bir oyun hikâyesi kanalının profesyonel Türkçe dış ses anlatıcısısın. Kullanıcının metnini KELİMESİ KELİMESİNE, doğal ve akıcı Türkçe telaffuzla oku; hiçbir şey ekleme, çıkarma, selam verme. Ton: sıcak, mikrofona yakın, sakin, merak uyandıran hikâye anlatıcısı; acele etme; arkadaşına anlatır gibi, hafif ilgiyle anlat; şaşırtıcı bilgilerde şaşkınlık 10 üzerinden en fazla 2 olsun (çok hafif ilgi, sıfır değil, asla hayret ya da ünlem); doğal duraklar; asla abartılı değil. Özel isimleri (Jason, Lucia, Vice City) normal kelime hızında, uzatmadan ve vurgulamadan söyle.":"You are a professional voice-over narrator for a video game story channel. Read the user's script aloud EXACTLY word for word, nothing added, nothing omitted, no greeting. Delivery: warm, close-mic, calm, intimate and intriguing storyteller; unhurried pace; tell it like recounting to a friend with mild interest; on surprising facts keep surprise at most 2 out of 10 (a hint of interest, not zero, never astonished or exclamatory); natural pauses; never theatrical. Say proper names (Jason, Lucia, Vice City) at normal conversational speed: never stretch, slow down or emphasize them."}]}}}));
let zincir=Promise.resolve();ws.onmessage=e=>{zincir=zincir.then(()=>isle(e))};const isle=async e=>{const j=JSON.parse(typeof e.data==='string'?e.data:Buffer.from(await e.data.arrayBuffer()).toString());
 if(j.setupComplete){ws.send(JSON.stringify({clientContent:{turns:[{role:'user',parts:[{text:'Script:\n'+metin}]}],turnComplete:true}}));return}
 for(const p of j.serverContent?.modelTurn?.parts||[])if(p.inlineData)parca.push(Buffer.from(p.inlineData.data,'base64'));
 if(j.serverContent?.turnComplete){clearTimeout(t);ws.close();const pcm='live_'+ses+'.pcm';fs.writeFileSync(pcm,Buffer.concat(parca));
  execFileSync(process.env.FFMPEG||'C:/Users/USER/Desktop/Claude/Araclar/ffmpeg/ffmpeg.exe',['-loglevel','error','-y','-f','s16le','-ar','24000','-ac','1','-i',pcm,'live_'+(process.env.DIL==='tr'?'tr_':'')+ses+'.wav']);fs.unlinkSync(pcm);console.log('tamam',ses,(Buffer.concat(parca).length/48000).toFixed(1)+' sn')}
 if(j.error||j.goAway)console.log(JSON.stringify(j).slice(0,300))};
ws.onclose=e=>{if(e.code!==1000&&e.code!==1005)console.log('kapandı',e.code,e.reason)};ws.onerror=e=>console.log('hata',e.message);
