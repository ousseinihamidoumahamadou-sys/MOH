---
name: promo-video
description: Generate a cinematic product/brand promo video (MP4) in the "Apple-style launch teaser" look — black background, hook question with glowing icons popping one by one, icons swirling into a colour nebula, white flash, logo reveal, 3D-tilted app-window feature shots with word-by-word captions, punchy statement lines and an end card, with a synced synthesized soundtrack and an optional French neural voice-over (local TTS, synced to the visuals, with subtitles). Use when the user asks for a promo / teaser / presentation / launch video, a "video like this one", a TikTok/Reels/Shorts brand video, or a motion presentation of a person, studio, product or service.
---

# promo-video

Turns a small JSON script into a ~30 s MP4 (16:9 or 9:16). Every frame is a pure
function of time, drawn in HTML/CSS by `engine/template.html`, screenshotted by
headless Chromium (Playwright) and encoded by ffmpeg — fully deterministic, no
After Effects needed.

## Workflow

1. **Collect the brief** (ask only for what is missing): brand name, what they do
   (3–6 services → hook icons), accent colour, tagline, 3–4 key benefits
   (→ feature scenes), 2–4 punchy words (→ statements), call to action / contact
   for the end card, language, format (16:9 / 9:16). Never invent contact details
   (phone, @handle, URL): leave a neutral CTA and tell the user where to add theirs.
2. **Write the config** — copy `examples/moh.json` and edit. Keep the narrative arc:
   `hook → merge → logo → feature ×3-4 → statements → endcard` (≈ 28–34 s).
3. **Check stills** before the full render (fast):
   `node engine/render.cjs my.json --out /tmp/x.mp4 --still 2.5,6.5,9,13,17`
   then look at the PNGs. Fix overflowing text, overlaps, empty frames.
4. **Render**: `node engine/render.cjs my.json [--out file.mp4] [--vertical]`
   (≈ 2–4 min for 30 s at 1080p). Options: `--fps 60`, `--no-audio`,
   `--music track.mp3` (use a user-supplied track instead of the synth).
5. Verify with ffprobe + a contact sheet
   (`ffmpeg -i out.mp4 -vf "fps=1,scale=480:-1,tile=6x6" -frames:v 1 sheet.jpg`), then deliver.

## Voice-over (optional, recommended)

Local neural TTS, no API key: `pip install piper-tts kokoro-onnx sherpa-onnx librosa`
(models auto-download from GitHub releases into `~/.cache/promo-video/voices`,
override with `PROMO_VOICES_DIR`).

1. Add `"voiceover": {"voice": "kokoro:ff_siwis", "speed": 1.05}` and a `vo` list
   to each scene: `{"say": "...", "text": "...", "at": 0.5}` or `{"gap": 0.15}`.
   - `say` = what the TTS reads; respell what it mispronounces
     ("mocheune dizaïne" for "motion design", "Mo" for "MOH"); `text` = subtitle.
   - Write for the picture: one short line per beat, spoken *while* it is on screen.
     In `hook`, one line per icon → the icon pops on its word (`popAt`).
     In `statements`, one line per statement → each lights up on its word (`highlightAt`).
   - Never let the TTS read a brand or a single word alone ("Mo." → "Voici Mo.",
     "Avec Mo, parlons…"); single statement words with a period are fine on Kokoro.
2. Pick / verify the voice: `python3 engine/vo_check.py my.json kokoro:ff_siwis piper:tom piper:upmc:1`
   re-transcribes every line with Whisper and scores it; fix lines under 0.85.
   French voices: `kokoro:ff_siwis` (female, most robust, default), `piper:tom` (male),
   `piper:upmc:1` (male), `piper:upmc:0` / `piper:siwis` (female).
3. `python3 engine/voiceover.py my.json` → `my.voice.wav`, `my.srt` (subtitles for
   TikTok/YouTube) and `my.timed.json` (scene durations stretched to fit the voice,
   sync points filled in).
4. Render the timed config: `node engine/render.cjs my.timed.json --out my.mp4`.
   The voice is EQ'd/compressed, the music ducks under it, master at −14 LUFS.
   `--no-voice` renders without it; `"musicVolume"` in the config sets the bed level.

Requirements: node, `playwright` (Chromium), ffmpeg. Font: Inter / Inter Display
(falls back to system sans).

## Config reference

```jsonc
{
  "width": 1920, "height": 1080, "fps": 30,       // --vertical → 1080x1920
  "audio": true,                                  // false = silent
  "brand": {
    "name": "MOH", "accent": "#ff5a1f", "tagline": "…",
    "markSvg": "<svg inner markup, viewBox 0 0 100 100, use currentColor>"  // optional logo mark
  },
  "scenes": [ { "type": "...", "duration": 3.5, ... } ]   // fadeIn / fadeOut optional
}
```

| type | fields | what it does |
|---|---|---|
| `hook` | `title`, `items:[{icon,label,color,svg?}]`, `iconSize?`, `step?` | Question at top, glowing icons pop in one by one, label under them crossfades |
| `merge` | `title`, `items?` (defaults to hook items) | Icons orbit into a colour nebula → rays → ring → white flash (no fade-out: cut into `logo`) |
| `logo` | `name?`, `tagline?`, `markSize?`, `wordSize?` | Flash clears, mark lands, wordmark slides out from behind it, tagline reveals |
| `feature` | `caption`, `mockup`, `accent?`, `windowTitle?` + mockup fields | Caption word-by-word + 3D-tilted app window that settles flat |
| `statements` | `lines:[…]` | Big stacked lines, highlight travels down, last stays lit |
| `endcard` | `pill?`, `sub?`, `badge?` | Logo lockup + pill (URL/handle/CTA) + subline + badge |

Icons available: `poster motion brand billboard social print video pen star web check`
(or pass raw `svg` inner markup, viewBox 64×64, `currentColor`).

Mockups (`feature.mockup`):
- `posters` — gallery of 8 posters + toast. Fields: `items:[{title,sub,bg,ink?,shape?}]`, `heading`, `subheading`, `toast` (`{n}` = count), `nav`.
- `motion` — motion-design editor: kinetic text, moving shapes, properties panel, timeline with keyframes & playhead. Field: `text`.
- `brand` — brand board: logo tile, palette, typography, business card, social post, sign. Fields: `palette`, `font`, `tileText`, `cardText`, `postText`.
- `billboard` — night city, poster pasted in strips onto a 4×3 billboard, lamps switch on. Field: `poster:{kicker,title,sub,titleSize,bg}`.

To add a new mockup or scene, add a function to `MOCKS` / `SCENES` in
`engine/template.html` returning `{update(t,d), cues}` — everything must be
computed from `t` (no CSS transitions, no `Date.now()`, no un-seeded random).
Cue types for the soundtrack: `pop`, `soft`, `whoosh`, `hit`.

## Style rules (what makes it look like the reference)

- Pure black background; colour only from glows, icons and one accent.
- Short captions (≤ 7 words), bold, centered top; words fade in with blur, grey → white.
- One idea per scene, 3–4.5 s each; total ≈ 30 s.
- Hook = a question about a pain point; merge title = "what if…" answer.
- Feature captions = benefit, not feature list ("Des affiches qui arrêtent le regard.").
- End on the brand + one clear call to action.
