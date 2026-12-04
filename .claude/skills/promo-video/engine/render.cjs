#!/usr/bin/env node
/*
 * promo-video renderer
 *   node render.cjs <config.json> [--out video.mp4] [--vertical] [--fps 30]
 *                   [--still 1.2,5,9.5] [--no-audio] [--music track.mp3]
 *
 * Loads template.html in headless Chromium, seeks every frame, screenshots it,
 * pipes the frames to ffmpeg (H.264) and muxes a synthesized soundtrack whose
 * hits / pops / whooshes are synced to the scene cues.
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { spawn, execFileSync } = require('child_process');

function parseArgs(argv) {
  const a = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const x = argv[i];
    if (x.startsWith('--')) {
      const k = x.slice(2);
      const next = argv[i + 1];
      if (next === undefined || next.startsWith('--')) a[k] = true; else { a[k] = next; i++; }
    } else a._.push(x);
  }
  return a;
}

/* ---------------- soundtrack synthesis (pure JS -> WAV) ---------------- */
function synth(duration, cues, scenes, sr = 44100) {
  const n = Math.ceil(duration * sr);
  const L = new Float32Array(n), R = new Float32Array(n);
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  // chord progression: tension (Am9) until the logo hit, then lift (Fmaj9 -> Cadd9 -> G6)
  const logo = scenes.find(s => s.type === 'logo');
  const lift = logo ? logo.start : duration * 0.35;
  const chords = [
    { t: 0, notes: [45, 52, 57, 60, 64, 71] },
    { t: lift, notes: [41, 48, 53, 57, 64, 67] },
    { t: lift + (duration - lift) * 0.34, notes: [48, 55, 60, 64, 67, 74] },
    { t: lift + (duration - lift) * 0.67, notes: [43, 50, 55, 59, 64, 69] }
  ];
  const XF = 0.9;
  for (let ci = 0; ci < chords.length; ci++) {
    const c = chords[ci], end = ci + 1 < chords.length ? chords[ci + 1].t : duration;
    const s0 = Math.max(0, Math.floor((c.t - XF) * sr)), s1 = Math.min(n, Math.ceil((end + XF) * sr));
    for (const m of c.notes) {
      const f = hz(m), amp = (m < 50 ? 0.05 : 0.028) * (ci === 0 ? 0.75 : 1);
      for (let i = s0; i < s1; i++) {
        const t = i / sr;
        const env = Math.min(1, Math.max(0, (t - (c.t - XF)) / XF)) * Math.min(1, Math.max(0, (end + XF - t) / XF));
        const lfo = 0.75 + 0.25 * Math.sin(2 * Math.PI * 0.18 * t + m);
        const v = amp * env * lfo;
        L[i] += v * (Math.sin(2 * Math.PI * f * 0.9985 * t) + 0.25 * Math.sin(2 * Math.PI * f * 2 * t));
        R[i] += v * (Math.sin(2 * Math.PI * f * 1.0015 * t) + 0.25 * Math.sin(2 * Math.PI * f * 2.003 * t));
      }
    }
  }
  // soft pulse after the logo (gives the promo some drive)
  const bpm = 110, beat = 60 / bpm;
  for (let bt = lift + beat * 2; bt < duration - 1.2; bt += beat) addKick(bt, 0.16);
  function addKick(t0, g) {
    const s0 = Math.floor(t0 * sr), len = Math.floor(0.45 * sr);
    let ph = 0;
    for (let i = 0; i < len && s0 + i < n; i++) {
      const t = i / sr, f = 45 + 90 * Math.exp(-t * 30);
      ph += 2 * Math.PI * f / sr;
      const v = g * Math.sin(ph) * Math.exp(-t * 7);
      L[s0 + i] += v; R[s0 + i] += v;
    }
  }
  let seed = 12345; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;
  for (const q of cues) {
    if (q.t < 0 || q.t >= duration) continue;
    const s0 = Math.floor(q.t * sr);
    if (q.type === 'pop') { // glassy blip + short echo
      const f = 880 * Math.pow(2, ((q.i || 0) % 5) * 2 / 12);
      for (let e = 0; e < 3; e++) {
        const off = Math.floor(e * 0.16 * sr), g = 0.13 * Math.pow(0.35, e);
        for (let i = 0; i < 0.35 * sr && s0 + off + i < n; i++) {
          const t = i / sr, v = g * Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 16) * Math.min(1, t * 400);
          if (e % 2) R[s0 + off + i] += v; else L[s0 + off + i] += v;
          if (e === 0) R[s0 + i] += v * 0.7;
        }
      }
    } else if (q.type === 'soft') { // airy tick
      let lp = 0;
      for (let i = 0; i < 0.4 * sr && s0 + i < n; i++) {
        const t = i / sr; lp += 0.08 * (rnd() - lp);
        const v = 0.25 * lp * Math.exp(-t * 9) + 0.05 * Math.sin(2 * Math.PI * 1320 * t) * Math.exp(-t * 20);
        L[s0 + i] += v; R[s0 + i] += v;
      }
    } else if (q.type === 'whoosh') { // rising filtered noise
      const len = Math.floor(q.len * sr); let lp = 0, lp2 = 0;
      for (let i = 0; i < len && s0 + i < n; i++) {
        const p = i / len, k = 0.01 + 0.25 * p * p;
        const x = rnd(); lp += k * (x - lp); lp2 += k * (lp - lp2);
        const v = 0.9 * Math.pow(p, 2.2) * lp2;
        L[s0 + i] += v * (1 - 0.3 * Math.sin(p * 9)); R[s0 + i] += v * (1 + 0.3 * Math.sin(p * 9));
      }
    } else if (q.type === 'hit') { // cinematic impact + shimmer
      addKick(q.t, 0.55);
      let lp = 0;
      for (let i = 0; i < 2.5 * sr && s0 + i < n; i++) {
        const t = i / sr; lp += 0.3 * (rnd() - lp);
        const v = 0.12 * lp * Math.exp(-t * 3) + 0.035 * Math.exp(-t * 1.3) * (Math.sin(2 * Math.PI * 1760 * t) + Math.sin(2 * Math.PI * 2637 * t));
        L[s0 + i] += v; R[s0 + i] += v * 0.95;
      }
    }
  }
  // master: fades, soft clip, normalize
  let peak = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr, f = Math.min(1, t / 1.0, (duration - t) / 1.6);
    L[i] = Math.tanh(L[i] * 1.2) * f; R[i] = Math.tanh(R[i] * 1.2) * f;
    peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  }
  const g = peak > 0 ? 0.89 / peak : 1;
  const buf = Buffer.alloc(44 + n * 4);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 4, 4); buf.write('WAVE', 8); buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(sr, 24);
  buf.writeUInt32LE(sr * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) { buf.writeInt16LE(Math.round(L[i] * g * 32767), 44 + i * 4); buf.writeInt16LE(Math.round(R[i] * g * 32767), 46 + i * 4); }
  return buf;
}

(async () => {
  const args = parseArgs(process.argv.slice(2));
  const cfgPath = args._[0];
  if (!cfgPath) { console.error('usage: node render.cjs <config.json> [--out out.mp4] [--vertical] [--still t1,t2] [--no-audio] [--music file] [--voice vo.wav | --no-voice]'); process.exit(1); }
  const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
  if (args.vertical) { cfg.width = 1080; cfg.height = 1920; }
  if (args.width) cfg.width = +args.width;
  if (args.height) cfg.height = +args.height;
  const W = cfg.width || 1920, H = cfg.height || 1080, FPS = +(args.fps || cfg.fps || 30);
  cfg.width = W; cfg.height = H;
  const out = path.resolve(args.out || cfgPath.replace(/\.json$/, '') + (args.vertical ? '-vertical' : '') + '.mp4');

  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  page.on('pageerror', e => { console.error('page error:', e.message); });
  await page.addInitScript(c => { window.__CONFIG = c; }, cfg);
  await page.goto('file://' + path.join(__dirname, 'template.html'));
  await page.waitForFunction(() => window.__READY === true, null, { timeout: 30000 });
  const duration = await page.evaluate(() => window.__DURATION);
  const cues = await page.evaluate(() => window.__CUES);
  const scenes = await page.evaluate(() => window.__SCENES);
  console.log(`timeline ${duration.toFixed(2)}s · ${scenes.map(s => `${s.type}@${s.start.toFixed(1)}`).join(' · ')}`);

  if (args.still) {
    const dir = path.dirname(out);
    for (const ts of String(args.still).split(',')) {
      await page.evaluate(t => window.seek(t), +ts);
      const f = path.join(dir, `${path.basename(out, '.mp4')}-still-${ts}.png`);
      await page.screenshot({ path: f });
      console.log('still', f);
    }
    await browser.close();
    return;
  }

  const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'promo-'));
  let audio = null;
  if (args.music) audio = path.resolve(args.music);
  else if (!args['no-audio'] && cfg.audio !== false) { audio = path.join(tmp, 'track.wav'); fs.writeFileSync(audio, synth(duration, cues, scenes)); }
  const voice = args['no-voice'] ? null : (args.voice || cfg.voice);
  if (voice && audio) {
    // voice: clean-up EQ + compression + a touch of room; music ducks under the voice; loudness -14 LUFS
    const mix = path.join(tmp, 'mix.wav');
    const fc = [
      '[1:a]aresample=44100,highpass=f=75,equalizer=f=220:t=q:w=1:g=-2,equalizer=f=3200:t=q:w=1.2:g=3,equalizer=f=9000:t=q:w=1:g=1.5,',
      'acompressor=threshold=-22dB:ratio=3:attack=5:release=90:makeup=3,aecho=0.85:0.6:35|60:0.12|0.06,',
      'pan=stereo|c0=c0|c1=c0,asplit=2[vmix][vsc];',
      '[0:a][vsc]sidechaincompress=threshold=0.025:ratio=8:attack=15:release=400:makeup=1[duck];',
      `[duck]volume=${cfg.musicVolume ?? 0.75}[m];[m][vmix]amix=inputs=2:normalize=0:duration=first,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=44100[out]`
    ].join('');
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', audio, '-i', path.resolve(path.dirname(cfgPath), voice), '-filter_complex', fc, '-map', '[out]', mix]);
    audio = mix;
    console.log('voice-over mixed:', voice);
  }

  const total = Math.round(duration * FPS);
  const ffArgs = ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-'];
  if (audio) ffArgs.push('-i', audio);
  ffArgs.push('-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', String(FPS));
  if (audio) ffArgs.push('-c:a', 'aac', '-b:a', '192k', '-af', `afade=t=out:st=${Math.max(0, duration - 1)}:d=1`, '-t', duration.toFixed(3));
  ffArgs.push('-movflags', '+faststart', out);
  const ff = spawn('ffmpeg', ffArgs, { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((res, rej) => ff.on('close', c => c === 0 ? res() : rej(new Error('ffmpeg exited ' + c))));
  const t0 = Date.now();
  for (let f = 0; f < total; f++) {
    await page.evaluate(t => window.seek(t), f / FPS);
    const buf = await page.screenshot({ type: 'jpeg', quality: 93 });
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if (f % (FPS * 2) === 0) process.stdout.write(`\rframe ${f}/${total} (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
  }
  ff.stdin.end();
  await done;
  await browser.close();
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`\nwrote ${out}`);
  try { console.log(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration,size', '-of', 'default=nw=1', out]).toString().trim()); } catch (_) {}
})().catch(e => { console.error(e); process.exit(1); });
