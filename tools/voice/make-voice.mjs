// Turns lines.json into WAV files in ../../reel/voice, using the Kokoro voice model on this computer.
import { StyleTextToSpeech2Model, AutoTokenizer, Tensor, env } from '@huggingface/transformers'; import fs from 'node:fs'; import { phonemize } from 'phonemizer';
// English by default; VOICE_LANG=ur makes the Urdu version from lines.json
const EN = process.env.VOICE_LANG !== 'ur';
async function toIPA(t) { let o = ''; for (const part of t.split(/([,.!?;:]+\s*)/)) o += /^[,.!?;:]/.test(part) || !part ? part : (await phonemize(part, 'en-us')).join(' '); for (const [a, b] of [['tʃ', 'ʧ'], ['dʒ', 'ʤ'], ['aɪ', 'I'], ['aʊ', 'W'], ['eɪ', 'A'], ['ɔɪ', 'Y'], ['oʊ', 'O'], ['ɚɹ', 'əɹ'], ['ɚ', 'əɹ'], ['ɜːɹ', 'ɜɹ'], ['ɜː', 'ɜɹ'], ['ɐ', 'ə'], ['ɾ', 'T'], ['ː', '']]) o = o.replaceAll(a, b); // the symbols this model was trained on
  return o.replace(/ʲ/g, 'j').replace(/r/g, 'ɹ').replace(/x/g, 'k').replace(/ɬ/g, 'l').trim(); }
env.cacheDir = './model-cache'; const ID = 'onnx-community/Kokoro-82M-v1.0-ONNX', VOICE = process.env.VOICE || (EN ? 'am_michael' : 'hm_omega'), SPEED = +(process.env.SPEED || (EN ? 1.17 : 1.2)), OUT = '../../reel/voice'; fs.mkdirSync(OUT, { recursive: true });
if (!fs.existsSync(`${VOICE}.bin`)) fs.writeFileSync(`${VOICE}.bin`, Buffer.from(await (await fetch(`https://huggingface.co/${ID}/resolve/main/voices/${VOICE}.bin`)).arrayBuffer()));
const vb = fs.readFileSync(`${VOICE}.bin`), style = new Float32Array(vb.buffer.slice(vb.byteOffset, vb.byteOffset + vb.length)), tok = await AutoTokenizer.from_pretrained(ID), model = await StyleTextToSpeech2Model.from_pretrained(ID, { dtype: 'fp32', device: 'cpu' }), R = 24000;
for (const l of JSON.parse(fs.readFileSync(EN ? 'lines-en.json' : 'lines.json', 'utf8'))) {
  const ipa = (l.ipa || (await toIPA(l.text))).normalize('NFD').replace(/ç/g, 'ç'), { input_ids } = tok(ipa, { truncation: true }), n = input_ids.dims.at(-1) - 2, chars = [...ipa].length;
  const { waveform } = await model({ input_ids, style: new Tensor('float32', style.slice(n * 256, n * 256 + 256), [1, 256]), speed: new Tensor('float32', [SPEED], [1]) }); let d = waveform.data;
  let a = 0, b = d.length - 1; while (a < b && Math.abs(d[a]) < (EN ? 0.005 : 0.012)) a++; while (b > a && Math.abs(d[b]) < (EN ? 0.005 : 0.012)) b--; d = d.slice(Math.max(0, a - 480), Math.min(d.length, b + 1900));
  let sq = 0, pk = 0; for (const x of d) { sq += x * x; pk = Math.max(pk, Math.abs(x)); } d = d.map((x) => (x * 0.95) / Math.max(pk, 0.95)); const h = Buffer.alloc(44 + d.length * 2); h.write('RIFF'); h.writeUInt32LE(36 + d.length * 2, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(R, 24); h.writeUInt32LE(R * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(d.length * 2, 40); d.forEach((x, i) => h.writeInt16LE(Math.max(-1, Math.min(1, x)) * 32767, 44 + i * 2));
  fs.writeFileSync(`${OUT}/${l.id}.wav`, h); console.log(l.id.padEnd(8), (d.length / R).toFixed(2) + 's', 'rms', Math.sqrt(sq / d.length).toFixed(3), 'peak', pk.toFixed(2), EN && process.env.SHOW ? ipa : chars === n ? '' : `DROPPED ${chars - n} symbols`);
}
