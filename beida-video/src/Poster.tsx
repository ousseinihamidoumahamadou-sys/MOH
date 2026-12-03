import React from 'react';
import {AbsoluteFill, Easing, Interactive, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {ART_H, ART_W, C, RING} from './palette';
import {FONTS} from './fonts';
import {GLITTER, RASP_SEEDS, WASHES} from './texture';

const CL = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const OUT = Easing.bezier(0.16, 1, 0.3, 1);
const POP = Easing.spring({damping: 12});

const Heart: React.FC<{x: number; y: number; s: number; fill: string; scale?: number}> = ({x, y, s, fill, scale = 1}) => (
  <path
    transform={`translate(${x} ${y}) scale(${s * scale})`}
    d="M0 6 C-10 -2 -10 -12 -3 -12 C0 -12 0 -9 0 -8 C0 -9 0 -12 3 -12 C10 -12 10 -2 0 6Z"
    fill={fill}
  />
);

const Art: React.FC<{children: React.ReactNode}> = ({children}) => (
  <svg width={ART_W} height={ART_H} viewBox={`0 0 ${ART_W} ${ART_H}`} fill="none" strokeLinecap="round" strokeLinejoin="round" style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
    {children}
  </svg>
);

/* ---------- 1. Watercolor washes: each blooms outward ---------- */
export const Washes: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <Art>
      <defs>
        {WASHES.map((w) => (
          <mask key={w.id} id={`m-${w.id}`} maskUnits="userSpaceOnUse" x="0" y="0" width={ART_W} height={ART_H}>
            {w.layers.map((d, i) => (
              <path key={i} d={d} fill="#fff" fillOpacity={0.042} />
            ))}
          </mask>
        ))}
      </defs>
      {WASHES.map((w) => {
        const t = interpolate(frame, [w.delay, w.delay + 50], [0, 1], {...CL, easing: OUT});
        return (
          <g key={w.id} opacity={0.55 * t} transform={`translate(${w.cx} ${w.cy}) scale(${0.6 + 0.4 * t}) translate(${-w.cx} ${-w.cy})`}>
            <rect width={ART_W} height={ART_H} fill={w.color} mask={`url(#m-${w.id})`} />
          </g>
        );
      })}
    </Art>
  );
};

/* ---------- 2. Hand-drawn ring draws itself ---------- */
export const Ring: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const {cx, cy, r} = RING;
  const L = 2 * Math.PI * r;
  const draw = interpolate(frame, [0, 1.5 * fps], [1, 0], {...CL, easing: Easing.bezier(0.65, 0, 0.35, 1)});
  const draw2 = interpolate(frame, [0.3 * fps, 1.9 * fps], [1, 0], {...CL, easing: Easing.bezier(0.65, 0, 0.35, 1)});
  return (
    <Art>
      <g transform={`rotate(-90 ${cx} ${cy})`}>
        <circle cx={cx} cy={cy} r={r} stroke={C.rasp} strokeWidth={3.2} strokeDasharray={L} strokeDashoffset={L * draw} />
        <circle cx={cx} cy={cy} r={r - 12} stroke={C.caramel} strokeWidth={1} opacity={0.8} strokeDasharray={L} strokeDashoffset={-L * draw2} />
      </g>
      <ellipse cx={cx + 5} cy={cy - 3} rx={r + 9} ry={r + 5} stroke={C.cocoa} strokeWidth={1.2} transform={`rotate(-8 ${cx} ${cy})`} strokeDasharray="1600 140" opacity={0.7 * (1 - draw2)} />
    </Art>
  );
};

/* ---------- 3. Glitter sweeps along the arc, then twinkles ---------- */
export const Glitter: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const sweep = 1.6 * fps;
  return (
    <Art>
      {GLITTER.map((g, i) => {
        const start = g.order * sweep;
        const s = interpolate(frame, [start, start + 10], [0, 1], {...CL, easing: POP});
        if (s <= 0) return null;
        const tw = frame > start + 10 ? 0.75 + 0.25 * Math.sin(frame * 0.12 + g.twinkle) : 1;
        return <circle key={i} cx={g.x} cy={g.y} r={g.r * s} fill={g.color} opacity={g.alpha * tw} />;
      })}
    </Art>
  );
};

/* ---------- 4. Caramel sprig grows leaf by leaf ---------- */
export const Sprig: React.FC = () => {
  const frame = useCurrentFrame();
  const stem = interpolate(frame, [0, 22], [220, 0], {...CL, easing: OUT});
  const leaves: [number, number, number][] = [[-40, 18, -1], [-5, 6, 1], [25, -4, -1], [55, -16, 1], [85, -27, -1]];
  return (
    <Art>
      <g transform="translate(470 470) rotate(-22)">
        <path d="M-80 30 C-20 10 40 -10 120 -40" stroke={C.caramel} strokeWidth={2.4} strokeDasharray={220} strokeDashoffset={stem} />
        {leaves.map(([x, y, s2], i) => {
          const k = interpolate(frame, [6 + i * 4, 20 + i * 4], [0, 1], {...CL, easing: POP});
          return (
            <path key={i} transform={`translate(${x} ${y}) scale(${k}) translate(${-x} ${-y})`} d={`M${x} ${y} q18 ${s2 * -26} 44 ${s2 * -30} q-6 ${s2 * 22} -44 ${s2 * 30}z`} fill={i % 2 ? '#E3B589' : '#D9A777'} opacity={0.9} />
          );
        })}
      </g>
    </Art>
  );
};

/* ---------- 5. Cake rises onto the stand, then the chocolate drips ---------- */
const tierPath = (x: number, y: number, w: number, drips: number[], grow: number) => {
  let d = `M${x} ${y + 2} H${x + w} V${y + 22}`;
  const n = drips.length;
  for (let i = n - 1; i >= 0; i--) {
    const x1 = x + (w * (i + 1)) / n;
    const x0 = x + (w * i) / n;
    const mid = (x0 + x1) / 2;
    const L = Math.max(0.01, drips[i] * grow);
    const r = Math.min(9, 9 * grow + 0.01);
    d += ` L${x1 - 6} ${y + 22} Q${mid + 10} ${y + 22} ${mid + r} ${y + 22 + L} a${r} ${r} 0 0 1 ${-2 * r} 0 Q${mid - 10} ${y + 22} ${x0 + 6} ${y + 22}`;
  }
  return d + ` L${x} ${y + 22} Z`;
};

const Tier: React.FC<{x: number; y: number; w: number; h: number; drips: number[]; grow: number; pour: number}> = ({x, y, w, h, drips, grow, pour}) => (
  <g>
    <rect x={x} y={y} width={w} height={h} rx={4} fill={C.cream} stroke={C.rasp} strokeWidth={2.6} />
    <g style={{clipPath: `inset(0 ${(1 - pour) * 100}% -200px 0)`}}>
      <path d={tierPath(x, y, w, drips, grow)} fill={C.cocoa} />
      <path d={`M${x + 2} ${y + 3} H${x + w - 2}`} stroke={C.cocoaLight} strokeWidth={3} />
    </g>
  </g>
);

export const Cake: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const standIn = interpolate(frame, [0, 0.6 * fps], [0, 1], {...CL, easing: OUT});
  const bottomIn = interpolate(frame, [0.25 * fps, 0.9 * fps], [0, 1], {...CL, easing: OUT});
  const topIn = interpolate(frame, [0.5 * fps, 1.15 * fps], [0, 1], {...CL, easing: OUT});
  const pourB = interpolate(frame, [1.1 * fps, 1.6 * fps], [0, 1], {...CL, easing: Easing.inOut(Easing.quad)});
  const pourT = interpolate(frame, [1.3 * fps, 1.8 * fps], [0, 1], {...CL, easing: Easing.inOut(Easing.quad)});
  const dripB = interpolate(frame, [1.4 * fps, 2.6 * fps], [0, 1], {...CL, easing: Easing.out(Easing.cubic)});
  const dripT = interpolate(frame, [1.6 * fps, 2.8 * fps], [0, 1], {...CL, easing: Easing.out(Easing.cubic)});
  return (
    <Art>
      <g opacity={standIn} transform={`translate(0 ${(1 - standIn) * 40})`}>
        <ellipse cx={800} cy={905} rx={250} ry={18} fill={C.blush} stroke={C.rasp} strokeWidth={2.4} />
        <path d="M786 922 V990 M814 922 V990" stroke={C.rasp} strokeWidth={2.4} />
        <path d="M712 1000 q88 -26 176 0 z" fill={C.blush} stroke={C.rasp} strokeWidth={2.4} />
      </g>
      <g opacity={bottomIn} transform={`translate(0 ${(1 - bottomIn) * -70})`}>
        <Tier x={645} y={770} w={310} h={128} drips={[30, 14, 36, 20, 28, 12, 34, 18, 26]} grow={dripB} pour={pourB} />
        {Array.from({length: 13}, (_, i) => (
          <circle key={i} cx={663 + i * 22.8} cy={880} r={3.4 * interpolate(frame, [0.9 * fps + i, 1.1 * fps + i], [0, 1], CL)} fill={C.caramel} />
        ))}
        {[700, 750, 800, 850, 900].map((x, i) => (
          <Heart key={x} x={x} y={852} s={1.35} fill={i % 2 ? C.raspSoft : C.rasp} scale={interpolate(frame, [2.4 * fps + i * 3, 2.8 * fps + i * 3], [0, 1], {...CL, easing: POP})} />
        ))}
      </g>
      <g opacity={topIn} transform={`translate(0 ${(1 - topIn) * -90})`}>
        <Tier x={695} y={655} w={210} h={108} drips={[26, 14, 32, 16, 28, 12, 22]} grow={dripT} pour={pourT} />
        {Array.from({length: 9}, (_, i) => (
          <circle key={i} cx={712 + i * 22} cy={748} r={3.2 * interpolate(frame, [1.15 * fps + i, 1.35 * fps + i], [0, 1], CL)} fill={C.caramel} />
        ))}
      </g>
    </Art>
  );
};

/* ---------- 6. Raspberries pop, the cherry drops in with a bounce ---------- */
const Raspberry: React.FC<{x: number; y: number; r: number}> = ({x, y, r}) => (
  <g>
    {Array.from({length: 7}, (_, i) => {
      const an = (i / 7) * Math.PI * 2;
      return <circle key={i} cx={x + Math.cos(an) * r * 0.48} cy={y + Math.sin(an) * r * 0.48} r={r * 0.42} fill={C.rasp} />;
    })}
    <circle cx={x} cy={y} r={r * 0.45} fill="#C9475E" />
    {RASP_SEEDS.map(([a, b], i) => (
      <circle key={i} cx={x - r * 0.3 + a * r * 0.6} cy={y - r * 0.3 + b * r * 0.5} r={1.6} fill="#8E2238" opacity={0.7} />
    ))}
  </g>
);

export const Toppers: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const r1 = interpolate(frame, [0, 0.4 * fps], [0, 1], {...CL, easing: POP});
  const r2 = interpolate(frame, [0.1 * fps, 0.5 * fps], [0, 1], {...CL, easing: POP});
  const drop = interpolate(frame, [0.35 * fps, 1.2 * fps], [-520, 0], {...CL, easing: Easing.bounce});
  const vis = interpolate(frame, [0.35 * fps, 0.45 * fps], [0, 1], CL);
  const leaf = interpolate(frame, [1.1 * fps, 1.5 * fps], [0, 1], {...CL, easing: POP});
  return (
    <Art>
      <g transform={`translate(756 640) scale(${r1}) translate(-756 -640)`}><Raspberry x={756} y={640} r={20} /></g>
      <g transform={`translate(844 640) scale(${r2}) translate(-844 -640)`}><Raspberry x={844} y={640} r={20} /></g>
      <g transform={`translate(0 ${drop})`} opacity={vis}>
        <path d="M800 610 C800 590 808 576 824 566" stroke={C.cocoa} strokeWidth={3} />
        <path transform={`translate(806 586) scale(${leaf}) translate(-806 -586)`} d="M806 586 q22 -30 50 -28 q-10 26 -50 28z" fill={C.leaf} />
        <circle cx={800} cy={626} r={21} fill={C.rasp} />
        <circle cx={793} cy={619} r={5} fill="#fff" opacity={0.5} />
      </g>
    </Art>
  );
};

/* ---------- 7. Heart medallion pops; the whisk keeps whisking ---------- */
export const HeartWhisk: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const k = interpolate(frame, [0, 0.6 * fps], [0, 1], {...CL, easing: POP});
  const whisk = 24 + 9 * Math.sin((frame / fps) * Math.PI * 2.2) * interpolate(frame, [0.4 * fps, 0.8 * fps], [0, 1], CL);
  return (
    <Art>
      <g transform={`translate(1120 1020) scale(${k})`}>
        <path d="M0 92 C-120 10 -112 -78 -50 -78 C-20 -78 0 -56 0 -40 C0 -56 20 -78 50 -78 C112 -78 120 10 0 92Z" fill={C.heartFill} stroke={C.rasp} strokeWidth={3} />
        <path d="M0 104 C-136 14 -126 -90 -52 -90" stroke={C.rasp} strokeWidth={1.2} opacity={0.55} />
        <path d="M-62 -4 H62 C58 40 30 58 0 58 C-30 58 -58 40 -62 -4Z" fill={C.cream} stroke={C.cocoa} strokeWidth={2.6} />
        <path d="M-62 -4 H62" stroke={C.cocoa} strokeWidth={3} />
        <g transform={`translate(10 4) rotate(${whisk}) scale(1.25)`}>
          <path d="M0 -104 V-56" stroke={C.rasp} strokeWidth={6} />
          <path d="M0 -56 C-26 -40 -24 -6 0 0 C24 -6 26 -40 0 -56 M0 -56 C-10 -40 -10 -8 0 0 C10 -8 10 -40 0 -56" stroke={C.cocoa} strokeWidth={2} />
        </g>
        <Heart x={-46} y={-30} s={1.1} fill={C.rasp} />
        <Heart x={52} y={-98} s={0.8} fill={C.raspSoft} />
      </g>
    </Art>
  );
};

/* ---------- 8. Name is written left→right, then two berries drop onto the ï ---------- */
export const NameReveal: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const wipe = interpolate(frame, [0, 1.3 * fps], [100, -5], {...CL, easing: Easing.bezier(0.45, 0, 0.25, 1)});
  return (
    <>
      <div style={{position: 'absolute', left: 0, right: 0, top: 1170, textAlign: 'center', fontFamily: FONTS.script, fontSize: 228, lineHeight: 1, color: C.cocoa, whiteSpace: 'nowrap', clipPath: `inset(-40px ${wipe}% -60px -40px)`}}>
        Be{'ı'}da
      </div>
      {[867.2, 897.2].map((x, i) => (
        <div
          key={x}
          style={{
            position: 'absolute', left: x, top: 1218.4, width: 22, height: 22, borderRadius: '50%', background: C.rasp,
            boxShadow: 'inset -4px -4px 0 rgba(0,0,0,.12)',
            translate: `0px ${interpolate(frame, [1.2 * fps + i * 4, 1.75 * fps + i * 4], [-160, 0], {...CL, easing: Easing.bounce})}px`,
            opacity: interpolate(frame, [1.2 * fps + i * 4, 1.3 * fps + i * 4], [0, 1], CL),
          }}
        />
      ))}
    </>
  );
};

/* ---------- 9. PÂTISSERIE settles while its rules extend ---------- */
export const PatisserieLine: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const line = interpolate(frame, [0, 0.8 * fps], [0, 1], {...CL, easing: OUT});
  return (
    <div style={{position: 'absolute', left: 0, right: 0, top: 1428, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 34}}>
      <svg width={160} height={12} style={{scale: `${line} 1`, transformOrigin: 'right center'}}>
        <path d="M6 6 H156" stroke={C.caramel} strokeWidth={1.6} />
        <rect x={2} y={2} width={6} height={6} transform="rotate(45 5 5) translate(1 1)" fill={C.rasp} />
      </svg>
      <span
        style={{
          fontFamily: FONTS.display, fontSize: 52, color: C.cocoa, whiteSpace: 'nowrap',
          letterSpacing: `${interpolate(frame, [0, 1 * fps], [0.9, 0.42], {...CL, easing: OUT})}em`,
          paddingLeft: '0.42em',
          opacity: interpolate(frame, [0, 0.6 * fps], [0, 1], CL),
        }}
      >
        PÂTISSERIE
      </span>
      <svg width={160} height={12} style={{scale: `${line} 1`, transformOrigin: 'left center'}}>
        <path d="M4 6 H154" stroke={C.caramel} strokeWidth={1.6} />
        <rect x={152} y={2} width={6} height={6} transform="rotate(45 155 5)" fill={C.rasp} />
      </svg>
    </div>
  );
};

/* ---------- 10. Generic fade-up line of text ---------- */
export const FadeUp: React.FC<{top: number; style: React.CSSProperties; children: React.ReactNode}> = ({top, style, children}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  return (
    <div
      style={{
        position: 'absolute', left: 0, right: 0, top, textAlign: 'center', whiteSpace: 'nowrap',
        opacity: interpolate(frame, [0, 0.6 * fps], [0, 1], CL),
        translate: interpolate(frame, [0, 0.8 * fps], ['0px 28px', '0px 0px'], {...CL, easing: OUT}),
        ...style,
      }}
    >
      {children}
    </div>
  );
};

/* ---------- 11. Call-to-action pill pops, then breathes ---------- */
export const OrderButton: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const pop = interpolate(frame, [0, 0.6 * fps], [0, 1], {...CL, easing: POP});
  const breathe = 1 + 0.025 * Math.sin(((frame - 0.6 * fps) / fps) * Math.PI * 1.4) * interpolate(frame, [0.6 * fps, 1 * fps], [0, 1], CL);
  return (
    <div style={{position: 'absolute', left: 556, top: 1748, width: 488, height: 78, borderRadius: 39, background: C.rasp, boxShadow: '0 10px 26px -10px rgba(181,56,79,.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', scale: `${pop * breathe}`}}>
      <span style={{fontFamily: FONTS.mono, fontSize: 25, letterSpacing: '0.34em', paddingLeft: '0.34em', color: C.cream, textTransform: 'uppercase'}}>Commandes ouvertes</span>
    </div>
  );
};

/* ---------- 12. Three little hearts ---------- */
export const BottomHearts: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <Art>
      {[[764, 1.2, C.raspSoft], [800, 1.7, C.rasp], [836, 1.2, C.raspSoft]].map(([x, s, f], i) => (
        <Heart key={i} x={x as number} y={1898 - 4 * Math.max(0, Math.sin((frame - 20 - i * 6) * 0.12))} s={s as number} fill={f as string} scale={interpolate(frame, [i * 4, i * 4 + 14], [0, 1], {...CL, easing: POP})} />
      ))}
    </Art>
  );
};

/* ---------- Scene: timeline of the reveal ---------- */
export const BeidaPoster: React.FC = () => {
  const {fps, width, height} = useVideoConfig();
  const scale = width / ART_W;
  const top = (height - ART_H * scale) / 2;
  return (
    <AbsoluteFill style={{backgroundColor: C.cream}}>
      <div style={{position: 'absolute', left: 0, top, width: ART_W, height: ART_H, scale: `${scale}`, transformOrigin: '0 0'}}>
        <Interactive.Div name="Aquarelle" from={0}><Washes /></Interactive.Div>
        <Interactive.Div name="Cercle" from={Math.round(0.3 * fps)}><Ring /></Interactive.Div>
        <Interactive.Div name="Paillettes" from={Math.round(0.8 * fps)}><Glitter /></Interactive.Div>
        <Interactive.Div name="Branche" from={Math.round(1.4 * fps)}><Sprig /></Interactive.Div>
        <Interactive.Div name="Gâteau" from={Math.round(1.5 * fps)}><Cake /></Interactive.Div>
        <Interactive.Div name="Cerise et framboises" from={Math.round(4.2 * fps)}><Toppers /></Interactive.Div>
        <Interactive.Div name="Cœur et fouet" from={Math.round(4.6 * fps)}><HeartWhisk /></Interactive.Div>
        <Interactive.Div name="Fait main" from={Math.round(0.2 * fps)}>
          <FadeUp top={118} style={{fontFamily: FONTS.mono, fontSize: 24, letterSpacing: '0.5em', color: '#6B4A3E', textTransform: 'uppercase'}}>
            Fait main <span style={{color: C.caramel}}>·</span> Sur commande
          </FadeUp>
        </Interactive.Div>
        <Interactive.Div name="Nom Beïda" from={Math.round(5.2 * fps)}><NameReveal /></Interactive.Div>
        <Interactive.Div name="Pâtisserie" from={Math.round(6.4 * fps)}><PatisserieLine /></Interactive.Div>
        <Interactive.Div name="Slogan" from={Math.round(7 * fps)}>
          <FadeUp top={1540} style={{fontFamily: FONTS.serifItalic, fontSize: 66, color: C.rasp}}>Des douceurs faites avec amour.</FadeUp>
        </Interactive.Div>
        <Interactive.Div name="Catégories" from={Math.round(7.4 * fps)}>
          <FadeUp top={1655} style={{fontFamily: FONTS.mono, fontSize: 28, letterSpacing: '0.42em', color: C.cocoa, textTransform: 'uppercase'}}>
            Gâteaux <span style={{color: C.caramel}}>·</span> Cakes <span style={{color: C.caramel}}>·</span> Sucreries
          </FadeUp>
        </Interactive.Div>
        <Interactive.Div name="Bouton commandes" from={Math.round(7.8 * fps)}><OrderButton /></Interactive.Div>
        <Interactive.Div name="Petits cœurs" from={Math.round(8.3 * fps)}><BottomHearts /></Interactive.Div>
      </div>
    </AbsoluteFill>
  );
};
