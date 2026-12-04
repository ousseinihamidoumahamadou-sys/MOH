import React from "react";
import {
  AbsoluteFill,
  Audio,
  Composition,
  Easing,
  Img,
  interpolate,
  interpolateColors,
  OffthreadVideo,
  Sequence,
  staticFile,
  useCurrentFrame,
} from "remotion";
import { loadFont } from "@remotion/fonts";

// ---------------------------------------------------------------------------
// Fonts (Inter ~ SF Pro look of the reference, Poppins for the brand wordmark)
// ---------------------------------------------------------------------------
const fonts: [string, string, string][] = [
  ["Inter", "inter-latin-400-normal.woff2", "400"],
  ["Inter", "inter-latin-500-normal.woff2", "500"],
  ["Inter", "inter-latin-600-normal.woff2", "600"],
  ["Inter", "inter-latin-700-normal.woff2", "700"],
  ["Poppins", "poppins-latin-300-normal.woff2", "300"],
  ["Poppins", "poppins-latin-600-normal.woff2", "600"],
  ["Poppins", "poppins-latin-700-normal.woff2", "700"],
];
fonts.forEach(([family, file, weight]) =>
  loadFont({ family, url: staticFile(`fonts/${file}`), weight }),
);

const FPS = 30;
const TOTAL = 450; // 15.0 s, identical to the original soundtrack
const W = 1920;
const H = 1080;

const ease = Easing.bezier(0.16, 1, 0.3, 1);
const easeInOut = Easing.bezier(0.65, 0, 0.35, 1);
const GREY = "#5c5c63";
const WHITE = "#f5f5f7";
const BLUE = "#3d55c4";
const ORANGE = "#ff8a2a";
const GREEN = "#2fd36b";

const k = (
  t: number,
  inp: number[],
  out: number[],
  e: (n: number) => number = ease,
) =>
  interpolate(t, inp, out, {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: e,
  });

// seconds -> frame helper
const s = (sec: number) => sec * FPS;

// ---------------------------------------------------------------------------
// Reference-style word: blur-in, rise, then grey -> white highlight
// ---------------------------------------------------------------------------
const Word: React.FC<{
  f: number;
  text: string;
  inAt: number; // seconds
  hlAt?: number; // seconds (undefined = appears directly white)
  grey?: string;
  glow?: boolean;
}> = ({ f, text, inAt, hlAt, grey = GREY, glow }) => {
  const a = s(inAt);
  const opacity = k(f, [a, a + 7], [0, 1]);
  const blur = k(f, [a, a + 9], [14, 0]);
  const y = k(f, [a, a + 10], [18, 0]);
  const color =
    hlAt === undefined
      ? WHITE
      : interpolateColors(f, [s(hlAt), s(hlAt) + 6], [grey, WHITE]);
  const g = hlAt === undefined ? 0 : k(f, [s(hlAt), s(hlAt) + 6], [0, 1]);
  return (
    <span
      style={{
        display: "inline-block",
        opacity,
        filter: `blur(${blur}px)`,
        translate: `0px ${y}px`,
        color,
        textShadow: glow
          ? `0 0 ${30 * g}px rgba(255,255,255,${0.45 * g})`
          : undefined,
        marginRight: "0.26em",
        whiteSpace: "pre",
      }}
    >
      {text}
    </span>
  );
};

// Scene envelope: blur/opacity in and out around the original cut points
const envelope = (f: number, start: number, end: number, inLen = 6, outLen = 5) => {
  const a = s(start);
  const b = s(end);
  const opacity = Math.min(
    k(f, [a - 1, a + inLen], [0, 1]),
    k(f, [b - outLen, b], [1, 0], easeInOut),
  );
  const blur = Math.max(
    k(f, [a - 1, a + inLen], [16, 0]),
    k(f, [b - outLen, b], [0, 18], easeInOut),
  );
  return { opacity, filter: `blur(${blur}px)` };
};

// Soft background used by the "studio" scenes (black + brand glow + vignette)
const DarkStage: React.FC<{ f: number; tint?: string; strength?: number }> = ({
  f,
  tint = BLUE,
  strength = 0.33,
}) => {
  const drift = Math.sin(f / 40) * 40;
  return (
    <AbsoluteFill style={{ backgroundColor: "#040406" }}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse 60% 55% at ${50 + drift / 30}% 58%, ${tint} 0%, transparent 70%)`,
          opacity: strength,
        }}
      />
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse at center, transparent 45%, rgba(0,0,0,0.85) 100%)",
        }}
      />
    </AbsoluteFill>
  );
};

const Watermark: React.FC<{ f: number }> = ({ f }) => (
  <div
    style={{
      position: "absolute",
      right: 56,
      bottom: 44,
      fontFamily: "Inter",
      fontWeight: 600,
      fontSize: 17,
      letterSpacing: "0.32em",
      color: "rgba(255,255,255,0.55)",
      opacity: k(f, [0, 8], [0, 1]) * k(f, [s(13.75), s(13.9)], [1, 0]),
    }}
  >
    DESIGN BY MOH
  </div>
);

const headline: React.CSSProperties = {
  fontFamily: "Inter",
  fontWeight: 600,
  letterSpacing: "-0.025em",
  color: WHITE,
  textAlign: "center",
  width: "100%",
  position: "absolute",
};

// ---------------------------------------------------------------------------
// 1) 0.00 – 1.25  "Au Niger,"  (city aerial, cinematic dark grade)
// ---------------------------------------------------------------------------
const SceneCity: React.FC<{ f: number }> = ({ f }) => {
  const env = envelope(f, 0, 1.25, 6, 4);
  return (
    <AbsoluteFill style={{ ...env, backgroundColor: "#000" }}>
      <AbsoluteFill
        style={{
          scale: k(f, [0, s(1.3)], [1.08, 1.18], (n) => n),
          filter: "brightness(0.62) saturate(0.9) contrast(1.05) blur(2px)",
        }}
      >
        <Sequence from={0} durationInFrames={s(1.3)} premountFor={30}>
          <OffthreadVideo src={staticFile("city_bg.mp4")} muted />
        </Sequence>
      </AbsoluteFill>
      <AbsoluteFill
        style={{
          background:
            "linear-gradient(180deg, rgba(0,0,0,0.6) 0%, rgba(0,0,0,0.1) 45%, rgba(0,0,0,0.7) 100%)",
        }}
      />
      <div
        style={{
          ...headline,
          top: 430,
          fontSize: 150,
          scale: k(f, [0, s(1.25)], [1.0, 1.06], (n) => n),
        }}
      >
        <Word f={f} text="Au" inAt={0.18} />
        <Word f={f} text="Niger," inAt={0.38} />
      </div>
      {/* Niger tricolour underline */}
      <div
        style={{
          position: "absolute",
          top: 640,
          left: W / 2 - 90,
          display: "flex",
          gap: 10,
          opacity: k(f, [s(0.55), s(0.75)], [0, 1]),
          scale: `${k(f, [s(0.55), s(0.85)], [0, 1])} 1`,
        }}
      >
        <div style={{ width: 52, height: 6, borderRadius: 3, background: ORANGE }} />
        <div style={{ width: 52, height: 6, borderRadius: 3, background: WHITE }} />
        <div style={{ width: 52, height: 6, borderRadius: 3, background: GREEN }} />
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// 2) 1.25 – 2.77  "Le marché se fait maintenant en ligne."  + converging glows
// ---------------------------------------------------------------------------
const Blob: React.FC<{
  f: number;
  color: string;
  from: [number, number];
  size: number;
}> = ({ f, color, from, size }) => {
  const p = k(f, [s(2.05), s(2.74)], [0, 1], easeInOut);
  const x = from[0] + (W / 2 - from[0]) * p + Math.sin(f / 9 + from[0]) * 18;
  const y = from[1] + (H / 2 - from[1]) * p + Math.cos(f / 11 + from[1]) * 18;
  return (
    <div
      style={{
        position: "absolute",
        left: x - size / 2,
        top: y - size / 2,
        width: size,
        height: size,
        borderRadius: "50%",
        background: color,
        filter: "blur(70px)",
        opacity: k(f, [s(1.75), s(2.1)], [0, 0.6]),
        scale: k(f, [s(1.75), s(2.1), s(2.5), s(2.77)], [0.4, 0.8, 0.9, 1.5]),
        mixBlendMode: "screen",
      }}
    />
  );
};

const SceneMarket: React.FC<{ f: number }> = ({ f }) => {
  const env = envelope(f, 1.25, 2.77, 6, 1);
  return (
    <AbsoluteFill style={{ ...env, backgroundColor: "#000" }}>
      <AbsoluteFill
        style={{
          scale: k(f, [s(1.25), s(2.8)], [1.12, 1.0], (n) => n),
          filter: `brightness(${k(f, [s(1.9), s(2.6)], [0.6, 0.22])}) saturate(0.95) blur(${k(f, [s(1.9), s(2.7)], [3, 14])}px)`,
        }}
      >
        <Sequence from={s(1.2)} durationInFrames={s(1.66)} premountFor={30}>
          <OffthreadVideo src={staticFile("market_bg.mp4")} muted />
        </Sequence>
      </AbsoluteFill>
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse at center, rgba(0,0,0,0.1) 30%, rgba(0,0,0,0.85) 100%)",
        }}
      />
      <Blob f={f} color={ORANGE} from={[300, 280]} size={300} />
      <Blob f={f} color={GREEN} from={[1640, 800]} size={300} />
      <Blob f={f} color={BLUE} from={[1620, 250]} size={340} />
      <Blob f={f} color={"#ffffff"} from={[320, 840]} size={220} />
      <div
        style={{
          ...headline,
          top: 400,
          fontSize: 104,
          lineHeight: 1.12,
          scale: k(f, [s(2.4), s(2.77)], [1, 0.94], easeInOut),
          opacity: k(f, [s(2.55), s(2.75)], [1, 0], easeInOut),
        }}
      >
        <div>
          <Word f={f} text="Le" inAt={1.25} />
          <Word f={f} text="marché" inAt={1.3} />
          <Word f={f} text="se" inAt={1.36} />
          <Word f={f} text="fait" inAt={1.42} />
        </div>
        <div>
          <Word f={f} text="maintenant" inAt={1.92} hlAt={2.02} glow />
          <Word f={f} text="en" inAt={1.96} hlAt={2.22} glow />
          <Word f={f} text="ligne." inAt={2.0} hlAt={2.4} glow />
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// 3) 2.77 – 5.50  Light burst -> logo reveal -> tagline
// ---------------------------------------------------------------------------
const SceneLogo: React.FC<{ f: number }> = ({ f }) => {
  const env = envelope(f, 2.77, 5.5, 1, 6);
  const flash = k(f, [s(2.77), s(2.87), s(3.3)], [0, 1, 0], easeInOut);
  const rays = k(f, [s(2.77), s(2.9), s(4.2)], [0, 1, 0.25], easeInOut);
  const iconX = k(f, [s(3.45), s(3.85)], [0, -300], ease);
  const word = k(f, [s(3.5), s(3.95)], [0, 1], ease);
  const push = k(f, [s(2.77), s(5.5)], [1.0, 1.07], (n) => n);
  return (
    <AbsoluteFill style={env}>
      <DarkStage f={f} strength={0.28} />
      {/* starburst rays like the reference */}
      <AbsoluteFill
        style={{
          opacity: rays,
          rotate: `${f * 0.25}deg`,
          background:
            "repeating-conic-gradient(from 0deg at 50% 50%, rgba(255,255,255,0.22) 0deg 0.5deg, transparent 0.5deg 5deg)",
          WebkitMaskImage:
            "radial-gradient(circle at center, transparent 6%, black 12%, transparent 55%)",
          scale: 1.6,
        }}
      />
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(circle at center, rgba(255,255,255,0.95) 0%, rgba(200,210,255,0.5) 18%, transparent 55%)",
          opacity: flash,
          scale: k(f, [s(2.77), s(3.3)], [0.6, 2.2]),
        }}
      />
      <AbsoluteFill style={{ scale: push }}>
        {/* glow behind the icon */}
        <div
          style={{
            position: "absolute",
            left: W / 2 - 260 + iconX,
            top: 400 - 260,
            width: 520,
            height: 520,
            borderRadius: "50%",
            background: BLUE,
            filter: "blur(110px)",
            opacity: 0.55,
          }}
        />
        <Img
          src={staticFile("logo_icon.png")}
          style={{
            position: "absolute",
            height: 270,
            left: W / 2 - 104 + iconX,
            top: 400 - 135,
            opacity: k(f, [s(2.8), s(3.05)], [0, 1]),
            filter: `blur(${k(f, [s(2.8), s(3.2)], [26, 0])}px) drop-shadow(0 0 30px rgba(120,150,255,0.55))`,
            scale: k(f, [s(2.8), s(3.4)], [1.6, 1], ease),
            rotate: `${k(f, [s(2.8), s(3.4)], [-25, 0], ease)}deg`,
          }}
        />
        {/* wordmark */}
        <div
          style={{
            position: "absolute",
            left: W / 2 - 165,
            top: 400 - 92,
            fontFamily: "Poppins",
            fontSize: 172,
            letterSpacing: "-0.02em",
            lineHeight: 1,
            opacity: word,
            filter: `blur(${(1 - word) * 18}px)`,
            translate: `${(1 - word) * 60}px 0px`,
            WebkitMaskImage: `linear-gradient(90deg, black ${word * 120 - 20}%, transparent ${word * 120}%)`,
          }}
        >
          <span style={{ fontWeight: 600, color: WHITE }}>Djogol</span>
          <span style={{ fontWeight: 300, color: "#9ea3b5" }}>zone</span>
        </div>
        {/* tagline – word by word, grey -> white */}
        <div style={{ ...headline, top: 640, fontSize: 56, fontWeight: 500 }}>
          {"Le plus grand marché en ligne du Niger".split(" ").map((w, i) => (
            <Word
              key={i}
              f={f}
              text={w}
              inAt={3.72 + i * 0.065}
              hlAt={3.95 + i * 0.07}
              grey="#4a4a52"
            />
          ))}
        </div>
        <div
          style={{
            position: "absolute",
            top: 745,
            left: W / 2 - 66,
            display: "flex",
            gap: 8,
            opacity: k(f, [s(4.35), s(4.6)], [0, 1]),
          }}
        >
          <div style={{ width: 38, height: 5, borderRadius: 3, background: ORANGE }} />
          <div style={{ width: 38, height: 5, borderRadius: 3, background: WHITE }} />
          <div style={{ width: 38, height: 5, borderRadius: 3, background: GREEN }} />
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// 4) 5.50 – 9.07  Categories on tilted glass cards + "+15 catégories"
// ---------------------------------------------------------------------------
const tiles: { img: string; label: string; at: number }[] = [
  { img: "tile_tel.png", label: "Téléphones", at: 5.58 },
  { img: "tile_parf.png", label: "Parfums", at: 6.18 },
  { img: "tile_elec.png", label: "Électronique", at: 6.68 },
  { img: "tile_mode.png", label: "Mode", at: 7.25 },
];

const SceneCategories: React.FC<{ f: number }> = ({ f }) => {
  const env = envelope(f, 5.5, 9.07, 6, 6);
  const count = Math.round(k(f, [s(8.0), s(8.5)], [5, 15], Easing.out(Easing.cubic)));
  const rowLift = k(f, [s(7.9), s(8.3)], [0, -70], easeInOut);
  return (
    <AbsoluteFill style={env}>
      <DarkStage f={f} strength={0.3} />
      {/* caption on top, reference style */}
      <div style={{ ...headline, top: 110, fontSize: 46, fontWeight: 600 }}>
        {"Tout le marché. Un seul endroit.".split(" ").map((w, i) => (
          <Word key={i} f={f} text={w} inAt={5.55 + i * 0.05} hlAt={5.75 + i * 0.25} />
        ))}
      </div>
      <AbsoluteFill
        style={{
          perspective: 1600,
          translate: `0px ${rowLift}px`,
          scale: k(f, [s(5.5), s(9.07)], [1.0, 1.05], (n) => n),
        }}
      >
        <div
          style={{
            position: "absolute",
            top: 330,
            left: 0,
            width: W,
            display: "flex",
            justifyContent: "center",
            gap: 64,
            transformStyle: "preserve-3d",
            rotate: `x ${k(f, [s(5.5), s(9.07)], [14, 6], (n) => n)}deg`,
          }}
        >
          {tiles.map((t, i) => {
            const a = s(t.at);
            const p = k(f, [a, a + 12], [0, 1], Easing.out(Easing.back(1.6)));
            const o = k(f, [a, a + 6], [0, 1]);
            return (
              <div key={i} style={{ width: 300, textAlign: "center" }}>
                <div
                  style={{
                    position: "relative",
                    width: 300,
                    height: 300,
                    borderRadius: 42,
                    overflow: "hidden",
                    opacity: o,
                    scale: 0.6 + 0.4 * p,
                    translate: `0px ${(1 - p) * 60}px`,
                    filter: `blur(${(1 - o) * 12}px)`,
                    boxShadow:
                      "0 40px 80px rgba(0,0,0,0.6), 0 0 0 1px rgba(255,255,255,0.12), 0 0 60px rgba(61,85,196,0.35)",
                  }}
                >
                  <Img
                    src={staticFile(t.img)}
                    style={{ width: "100%", height: "100%", objectFit: "cover", scale: 1.04 }}
                  />
                  {/* glass reflection */}
                  <div
                    style={{
                      position: "absolute",
                      inset: 0,
                      background:
                        "linear-gradient(135deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0) 40%)",
                    }}
                  />
                </div>
                <div
                  style={{
                    marginTop: 30,
                    fontFamily: "Inter",
                    fontWeight: 600,
                    fontSize: 34,
                    letterSpacing: "-0.01em",
                    color: interpolateColors(f, [a + 4, a + 12], [GREY, WHITE]),
                    opacity: k(f, [a + 3, a + 10], [0, 1]),
                    filter: `blur(${k(f, [a + 3, a + 10], [10, 0])}px)`,
                  }}
                >
                  {t.label}
                </div>
              </div>
            );
          })}
        </div>
      </AbsoluteFill>
      {/* +15 catégories */}
      <div
        style={{
          ...headline,
          top: 800,
          display: "flex",
          justifyContent: "center",
          alignItems: "baseline",
          gap: 26,
          opacity: k(f, [s(7.98), s(8.15)], [0, 1]),
          filter: `blur(${k(f, [s(7.98), s(8.2)], [16, 0])}px)`,
          scale: k(f, [s(7.98), s(8.4)], [0.9, 1], ease),
        }}
      >
        <span
          style={{
            fontSize: 150,
            fontWeight: 700,
            letterSpacing: "-0.04em",
            fontVariantNumeric: "tabular-nums",
            textShadow: `0 0 ${k(f, [s(8.45), s(8.6), s(9)], [0, 40, 10])}px rgba(255,255,255,0.5)`,
          }}
        >
          +{count}
        </span>
        <span
          style={{
            fontSize: 64,
            fontWeight: 600,
            color: interpolateColors(f, [s(8.4), s(8.6)], [GREY, WHITE]),
          }}
        >
          catégories
        </span>
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// 5) 9.07 – 10.30  Shield draw + "Vendeurs vérifiés."
// ---------------------------------------------------------------------------
const SceneVerified: React.FC<{ f: number }> = ({ f }) => {
  const env = envelope(f, 9.07, 10.3, 5, 5);
  const shield = k(f, [s(9.15), s(9.6)], [0, 1], easeInOut);
  const check = k(f, [s(9.72), s(9.95)], [0, 1], ease);
  const fill = k(f, [s(9.72), s(10.0)], [0, 1]);
  const SHIELD =
    "M100 10 L180 40 V105 C180 155 145 190 100 210 C55 190 20 155 20 105 V40 Z";
  return (
    <AbsoluteFill style={env}>
      <DarkStage f={f} tint={GREEN} strength={0.08 + 0.14 * fill} />
      <AbsoluteFill style={{ scale: k(f, [s(9.07), s(10.3)], [1.0, 1.06], (n) => n) }}>
        <svg
          viewBox="0 0 200 220"
          style={{
            position: "absolute",
            left: 420,
            top: 330,
            width: 380,
            height: 418,
            overflow: "visible",
            filter: `drop-shadow(0 0 ${24 * fill}px rgba(47,211,107,0.55))`,
          }}
        >
          <path d={SHIELD} fill={`rgba(47,211,107,${0.1 * fill})`} stroke="none" />
          <path
            d={SHIELD}
            fill="none"
            stroke={WHITE}
            strokeWidth={9}
            strokeLinejoin="round"
            pathLength={1}
            strokeDasharray={1}
            strokeDashoffset={1 - shield}
          />
          <path
            d="M62 112 L90 140 L142 82"
            fill="none"
            stroke={GREEN}
            strokeWidth={15}
            strokeLinecap="round"
            strokeLinejoin="round"
            pathLength={1}
            strokeDasharray={1}
            strokeDashoffset={1 - check}
          />
        </svg>
        <div
          style={{
            position: "absolute",
            left: 880,
            top: 395,
            fontFamily: "Inter",
            fontWeight: 600,
            fontSize: 124,
            letterSpacing: "-0.03em",
            lineHeight: 1.05,
          }}
        >
          <div>
            <Word f={f} text="Vendeurs" inAt={9.2} hlAt={9.5} />
          </div>
          <div>
            <Word f={f} text="vérifiés." inAt={9.3} hlAt={9.75} glow />
          </div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// 6) 10.30 – 13.90  App: phone (real footage, cut out) + download CTA
// ---------------------------------------------------------------------------
const Badge: React.FC<{ f: number; at: number; small: string; big: string; icon: React.ReactNode }> = ({
  f,
  at,
  small,
  big,
  icon,
}) => {
  const a = s(at);
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 18,
        padding: "16px 30px 16px 24px",
        borderRadius: 20,
        background: "rgba(255,255,255,0.06)",
        border: "1.5px solid rgba(255,255,255,0.28)",
        opacity: k(f, [a, a + 7], [0, 1]),
        filter: `blur(${k(f, [a, a + 8], [12, 0])}px)`,
        translate: `0px ${k(f, [a, a + 10], [20, 0])}px`,
      }}
    >
      {icon}
      <div style={{ fontFamily: "Inter", color: WHITE, lineHeight: 1.1 }}>
        <div style={{ fontSize: 20, fontWeight: 500, opacity: 0.75 }}>{small}</div>
        <div style={{ fontSize: 36, fontWeight: 600, letterSpacing: "-0.02em" }}>{big}</div>
      </div>
    </div>
  );
};

const PlayIcon = (
  <svg width="40" height="44" viewBox="0 0 40 44">
    <path d="M3 2 L37 22 L3 42 Z" fill="none" stroke={WHITE} strokeWidth="3.5" strokeLinejoin="round" />
  </svg>
);
const AppleIcon = (
  <svg width="40" height="46" viewBox="0 0 40 46">
    <path
      d="M20 13 C14 9 4 10 4 24 C4 34 11 44 16 44 C18.5 44 19 42.5 20 42.5 C21 42.5 21.5 44 24 44 C29 44 36 34 36 24 C36 10 26 9 20 13 Z M21 10 C21 5 24.5 2 28 1.5 C28 6 25 9.5 21 10 Z"
      fill={WHITE}
    />
  </svg>
);

const SceneApp: React.FC<{ f: number }> = ({ f }) => {
  const env = envelope(f, 10.3, 13.9, 4, 3);
  const start = s(10.3);
  // phone footage index (source frame index relative to 10.30 s), clamped to clean frames
  const idx = Math.max(12, Math.min(106, Math.round(f - start)));
  const enter = k(f, [start, start + 16], [0, 1], ease);
  return (
    <AbsoluteFill style={env}>
      <DarkStage f={f} strength={0.32} />
      <AbsoluteFill style={{ scale: k(f, [s(10.3), s(13.9)], [1.0, 1.05], (n) => n) }}>
        {/* phone glow */}
        <div
          style={{
            position: "absolute",
            left: 330,
            top: 260,
            width: 560,
            height: 620,
            borderRadius: "50%",
            background: BLUE,
            filter: "blur(130px)",
            opacity: 0.55 * enter,
          }}
        />
        <div style={{ position: "absolute", left: 250, top: -30, perspective: 1800 }}>
          <Img
            src={staticFile(`phone3/${String(idx).padStart(3, "0")}.webp`)}
            style={{
              width: 710,
              opacity: k(f, [start, start + 6], [0, 1]),
              translate: `0px ${(1 - enter) * 380}px`,
              rotate: `x ${(1 - enter) * 35}deg`,
              filter: `blur(${(1 - enter) * 14}px) drop-shadow(0 50px 60px rgba(0,0,0,0.7))`,
            }}
          />
        </div>
        <div style={{ position: "absolute", left: 1010, top: 210, width: 860 }}>
          <div
            style={{
              fontFamily: "Inter",
              fontWeight: 600,
              fontSize: 26,
              letterSpacing: "0.24em",
              color: "#8e8e96",
              opacity: k(f, [s(10.5), s(10.7)], [0, 1]),
              filter: `blur(${k(f, [s(10.5), s(10.75)], [10, 0])}px)`,
            }}
          >
            TÉLÉCHARGEZ L’APPLICATION
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 20,
              marginTop: 26,
              opacity: k(f, [s(10.98), s(11.2)], [0, 1]),
              filter: `blur(${k(f, [s(10.98), s(11.25)], [14, 0])}px)`,
              translate: `${k(f, [s(10.98), s(11.3)], [30, 0])}px 0px`,
            }}
          >
            <Img src={staticFile("logo_icon.png")} style={{ height: 96 }} />
            <div style={{ fontFamily: "Poppins", fontSize: 96, letterSpacing: "-0.02em", lineHeight: 1 }}>
              <span style={{ fontWeight: 600, color: WHITE }}>Djogol</span>
              <span style={{ fontWeight: 300, color: "#9ea3b5" }}>zone</span>
            </div>
          </div>
          <div style={{ display: "flex", gap: 24, marginTop: 44 }}>
            <Badge f={f} at={11.45} small="Disponible sur" big="Google Play" icon={PlayIcon} />
            <Badge f={f} at={11.58} small="Disponible sur" big="App Store" icon={AppleIcon} />
          </div>
          <div
            style={{
              marginTop: 70,
              fontFamily: "Inter",
              fontWeight: 600,
              fontSize: 80,
              letterSpacing: "-0.03em",
              lineHeight: 1.08,
            }}
          >
            <div>
              {"Le marché du Niger,".split(" ").map((w, i) => (
                <Word key={i} f={f} text={w} inAt={12.18 + i * 0.06} hlAt={12.45 + i * 0.12} />
              ))}
            </div>
            <div>
              {"dans votre poche.".split(" ").map((w, i) => (
                <Word key={i} f={f} text={w} inAt={12.4 + i * 0.06} hlAt={13.2 + i * 0.08} glow />
              ))}
            </div>
          </div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// 7) 13.90 – 15.00  Studio signature (original outro, upscaled)
// ---------------------------------------------------------------------------
const SceneOutro: React.FC<{ f: number }> = ({ f }) => (
  <AbsoluteFill
    style={{
      backgroundColor: "#000",
      opacity: k(f, [s(13.9) - 1, s(13.9) + 3], [0, 1]),
      filter: `blur(${k(f, [s(13.9) - 1, s(13.9) + 5], [14, 0])}px)`,
    }}
  >
    <Sequence from={s(13.9)} durationInFrames={TOTAL - s(13.9)} premountFor={30}>
      <OffthreadVideo src={staticFile("outro.mp4")} muted />
    </Sequence>
  </AbsoluteFill>
);

// ---------------------------------------------------------------------------
export const Main: React.FC = () => {
  const f = useCurrentFrame();
  const show = (a: number, b: number) => f >= s(a) - 2 && f < s(b) + 1;
  return (
    <AbsoluteFill style={{ backgroundColor: "#000", fontFamily: "Inter" }}>
      {/* Original soundtrack, untouched and frame-locked: every visual beat above
          is placed on the same timestamp as in the original edit. */}
      <Audio src={staticFile("audio.wav")} />
      {show(0, 1.25) && <SceneCity f={f} />}
      {show(1.25, 2.77) && <SceneMarket f={f} />}
      {show(2.77, 5.5) && <SceneLogo f={f} />}
      {show(5.5, 9.07) && <SceneCategories f={f} />}
      {show(9.07, 10.3) && <SceneVerified f={f} />}
      {show(10.3, 13.9) && <SceneApp f={f} />}
      {f >= s(13.9) - 2 && <SceneOutro f={f} />}
      {f < s(13.9) && <Watermark f={f} />}
    </AbsoluteFill>
  );
};

export const MyComposition = () => {
  return (
    <Composition
      id="DjogolZone"
      component={Main}
      durationInFrames={TOTAL}
      fps={FPS}
      width={W}
      height={H}
    />
  );
};
