import { useEffect, useId, useRef } from 'react';
import { useTheme } from '../../hooks/useTheme';

interface Petal {
  x: number;
  y: number;
  size: number;
  vy: number;
  vx: number;
  swayAmp: number;
  swaySpeed: number;
  swayPhase: number;
  rot: number;
  rotSpeed: number;
  flipPhase: number;
  flipSpeed: number;
  color: string;
  alpha: number;
}

const PEACH_COLORS = ['#F9A8D4', '#FDA4AF', '#F472B6', '#FBCFE8'];
const APRICOT_COLORS = ['#FDE047', '#F5C451', '#EAB308', '#FEF08A'];

function createPetal(width: number, height: number, isDark: boolean, randomY: boolean): Petal {
  const palette = isDark ? APRICOT_COLORS : PEACH_COLORS;
  return {
    x: Math.random() * width,
    y: randomY ? Math.random() * height : -18 - Math.random() * 40,
    size: 5.5 + Math.random() * 5,
    vy: 0.42 + Math.random() * 0.58,
    vx: -0.22 - Math.random() * 0.25,
    swayAmp: 0.35 + Math.random() * 0.55,
    swaySpeed: 0.008 + Math.random() * 0.01,
    swayPhase: Math.random() * Math.PI * 2,
    rot: Math.random() * Math.PI * 2,
    rotSpeed: (Math.random() - 0.5) * 0.02,
    flipPhase: Math.random() * Math.PI * 2,
    flipSpeed: 0.018 + Math.random() * 0.02,
    color: palette[Math.floor(Math.random() * palette.length)],
    alpha: isDark ? 0.52 + Math.random() * 0.32 : 0.56 + Math.random() * 0.32,
  };
}

/** Cánh hoa đào / hoa mai rơi nhẹ bằng Canvas (tự dừng khi ẩn tab, tôn trọng reduced-motion) */
function FallingPetalsCanvas({ isDark }: { isDark: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (reducedMotion.matches) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();

    const targetCount = width < 768 ? 9 : 18;
    const petals: Petal[] = Array.from({ length: targetCount }, () =>
      createPetal(width, height, isDark, true),
    );

    let rafId = 0;
    let paused = document.hidden;
    let lastTime = performance.now();

    const drawPetal = (p: Petal) => {
      const scaleY = 0.42 + 0.58 * Math.abs(Math.cos(p.flipPhase));
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.scale(1, scaleY);
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;

      const s = p.size;
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.bezierCurveTo(s * 0.85, -s * 0.6, s * 0.9, s * 0.55, 0, s);
      ctx.bezierCurveTo(-s * 0.9, s * 0.55, -s * 0.85, -s * 0.6, 0, -s);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const tick = (now: number) => {
      if (paused) return;
      const dt = Math.min((now - lastTime) / 16.67, 2.2);
      lastTime = now;

      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < petals.length; i++) {
        const p = petals[i];
        p.swayPhase += p.swaySpeed * dt;
        p.flipPhase += p.flipSpeed * dt;
        p.rot += p.rotSpeed * dt;
        p.x += (p.vx + Math.sin(p.swayPhase) * p.swayAmp) * dt;
        p.y += p.vy * dt;

        if (p.y > height + 24 || p.x < -30) {
          petals[i] = createPetal(width, height, isDark, false);
          petals[i].x = Math.random() * (width + 120);
        }
        drawPetal(p);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    const handleVisibility = () => {
      paused = document.hidden;
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (!paused) {
        lastTime = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const handleResize = () => {
      resize();
      const desired = width < 768 ? 9 : 18;
      while (petals.length < desired) {
        petals.push(createPetal(width, height, isDark, true));
      }
      if (petals.length > desired) {
        petals.length = desired;
      }
    };

    if (!paused) {
      rafId = window.requestAnimationFrame(tick);
    }

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('resize', handleResize);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('resize', handleResize);
    };
  }, [isDark]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[6] select-none"
    />
  );
}

/** Một bông hoa 5 cánh nhỏ tái sử dụng cho cành đào / cành mai */
function Blossom({
  cx,
  cy,
  r,
  petalFill,
  petalStroke,
  centerFill,
  rotate = 0,
}: {
  cx: number;
  cy: number;
  r: number;
  petalFill: string;
  petalStroke: string;
  centerFill: string;
  rotate?: number;
}) {
  const angles = [0, 72, 144, 216, 288];
  return (
    <g transform={`translate(${cx} ${cy}) rotate(${rotate})`}>
      {angles.map((deg) => (
        <ellipse
          key={deg}
          cx={0}
          cy={-r * 0.66}
          rx={r * 0.44}
          ry={r * 0.58}
          transform={`rotate(${deg})`}
          fill={petalFill}
          stroke={petalStroke}
          strokeWidth="0.7"
        />
      ))}
      <circle cx={0} cy={0} r={r * 0.25} fill={centerFill} />
      {[18, 90, 162, 234, 306].map((deg) => {
        const rad = (deg * Math.PI) / 180;
        const x2 = Math.cos(rad) * r * 0.46;
        const y2 = Math.sin(rad) * r * 0.46;
        return (
          <g key={deg}>
            <line
              x1={0}
              y1={0}
              x2={x2}
              y2={y2}
              stroke={centerFill}
              strokeWidth="0.65"
              opacity="0.85"
            />
            <circle cx={x2} cy={y2} r={0.95} fill="#FEF08A" />
          </g>
        );
      })}
    </g>
  );
}

/** Cành hoa đào hồng (Tết Sáng) hoặc hoa mai vàng (Tết Tối) vươn từ góc trên phải */
function BlossomBranchSvg({ variant }: { variant: 'peach' | 'apricot' }) {
  const isPeach = variant === 'peach';
  const branchColor = isPeach ? '#6B3E31' : '#785028';
  const branchHighlight = isPeach ? '#8D5848' : '#A67438';
  const petalMain = isPeach ? '#FBCFE8' : '#FDE047';
  const petalSoft = isPeach ? '#F9A8D4' : '#F5C451';
  const petalStroke = isPeach ? '#F472B6' : '#D97706';
  const centerColor = isPeach ? '#E11D48' : '#B45309';
  const budColor = isPeach ? '#FB7185' : '#FACC15';
  const leafColor = isPeach ? '#86A788' : '#9A7D3A';

  return (
    <svg
      viewBox="0 0 360 210"
      fill="none"
      aria-hidden="true"
      className="h-auto w-[145px] opacity-60 sm:w-[215px] sm:opacity-80 md:w-[280px] md:opacity-95 lg:w-[330px]"
    >
      {/* Cành chính & nhánh phụ */}
      <path
        d="M362 12 C318 28, 276 48, 224 62 C176 74, 134 62, 74 88"
        stroke={branchColor}
        strokeWidth="4.2"
        strokeLinecap="round"
      />
      <path
        d="M362 13 C318 29, 276 49, 224 63"
        stroke={branchHighlight}
        strokeWidth="1.4"
        strokeLinecap="round"
        opacity="0.65"
      />
      <path
        d="M274 44 C252 68, 232 96, 206 124"
        stroke={branchColor}
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <path
        d="M222 62 C202 44, 180 28, 152 22"
        stroke={branchColor}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M168 68 C154 88, 138 104, 118 114"
        stroke={branchColor}
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M312 30 C298 62, 294 86, 278 116"
        stroke={branchColor}
        strokeWidth="2.4"
        strokeLinecap="round"
      />

      {/* Lá non thanh mảnh */}
      <ellipse cx="294" cy="34" rx="8" ry="3.2" transform="rotate(-28 294 34)" fill={leafColor} opacity="0.65" />
      <ellipse cx="194" cy="54" rx="7" ry="2.8" transform="rotate(24 194 54)" fill={leafColor} opacity="0.6" />
      <ellipse cx="136" cy="78" rx="7" ry="2.6" transform="rotate(-18 136 78)" fill={leafColor} opacity="0.55" />
      <ellipse cx="242" cy="88" rx="7.5" ry="2.8" transform="rotate(38 242 88)" fill={leafColor} opacity="0.58" />

      {/* Nụ hoa nhỏ */}
      <circle cx="72" cy="88" r="4.2" fill={budColor} />
      <circle cx="150" cy="22" r="3.8" fill={budColor} />
      <circle cx="116" cy="115" r="3.8" fill={budColor} />
      <circle cx="276" cy="118" r="4" fill={budColor} />

      {/* Cụm bông hoa chính */}
      <Blossom cx={312} cy={46} r={16} petalFill={petalMain} petalStroke={petalStroke} centerFill={centerColor} rotate={12} />
      <Blossom cx={268} cy={62} r={18} petalFill={petalSoft} petalStroke={petalStroke} centerFill={centerColor} rotate={-14} />
      <Blossom cx={224} cy={56} r={14} petalFill={petalMain} petalStroke={petalStroke} centerFill={centerColor} rotate={28} />
      <Blossom cx={182} cy={36} r={13} petalFill={petalSoft} petalStroke={petalStroke} centerFill={centerColor} rotate={-8} />
      <Blossom cx={146} cy={70} r={15} petalFill={petalMain} petalStroke={petalStroke} centerFill={centerColor} rotate={20} />
      <Blossom cx={98} cy={80} r={11.5} petalFill={petalSoft} petalStroke={petalStroke} centerFill={centerColor} rotate={-22} />
      <Blossom cx={216} cy={112} r={14.5} petalFill={petalMain} petalStroke={petalStroke} centerFill={centerColor} rotate={15} />
      <Blossom cx={292} cy={86} r={13} petalFill={petalSoft} petalStroke={petalStroke} centerFill={centerColor} rotate={-18} />
      <Blossom cx={246} cy={92} r={10.5} petalFill={petalMain} petalStroke={petalStroke} centerFill={centerColor} rotate={34} />
      <Blossom cx={176} cy={96} r={10} petalFill={petalSoft} petalStroke={petalStroke} centerFill={centerColor} rotate={8} />
    </svg>
  );
}

/** Đèn lồng đỏ – vàng truyền thống (dùng cho Tết Tối) */
function LanternSvg({
  cordHeight = 36,
  scale = 1,
  className = '',
}: {
  cordHeight?: number;
  scale?: number;
  className?: string;
}) {
  const totalHeight = cordHeight + 92;
  const gradId = useId();
  return (
    <svg
      width={Math.round(56 * scale)}
      height={Math.round(totalHeight * scale)}
      viewBox={`0 0 56 ${totalHeight}`}
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <radialGradient id={gradId} cx="50%" cy="45%" r="55%">
          <stop offset="0%" stopColor="#FF7A45" />
          <stop offset="48%" stopColor="#DC2626" />
          <stop offset="100%" stopColor="#7F1D1D" />
        </radialGradient>
      </defs>
      {/* Dây treo vàng kim */}
      <line x1="28" y1="0" x2="28" y2={cordHeight + 4} stroke="#D4AF37" strokeWidth="1.4" opacity="0.85" />
      <circle cx="28" cy={cordHeight + 3} r="2.2" fill="#F5C451" />
      {/* Nắp trên vàng kim */}
      <rect x="20" y={cordHeight + 5} width="16" height="4.5" rx="1.5" fill="#D4AF37" />
      {/* Thân đèn lồng */}
      <ellipse cx="28" cy={cordHeight + 29} rx="21" ry="20" fill={`url(#${gradId})`} stroke="#F5C451" strokeWidth="1" strokeOpacity="0.55" />
      {/* Các nan cong dọc */}
      <ellipse cx="28" cy={cordHeight + 29} rx="13" ry="20" stroke="#FDE047" strokeWidth="0.7" strokeOpacity="0.4" />
      <ellipse cx="28" cy={cordHeight + 29} rx="5.5" ry="20" stroke="#FDE047" strokeWidth="0.7" strokeOpacity="0.4" />
      {/* Nắp dưới vàng kim */}
      <rect x="20" y={cordHeight + 48} width="16" height="4.5" rx="1.5" fill="#D4AF37" />
      {/* Tua rua đỏ vàng */}
      <line x1="28" y1={cordHeight + 53} x2="28" y2={cordHeight + 60} stroke="#F5C451" strokeWidth="1.5" />
      <circle cx="28" cy={cordHeight + 61} r="2.6" fill="#F5C451" />
      <path
        d={`M25.5 ${cordHeight + 64} L24.5 ${cordHeight + 84} M28 ${cordHeight + 64} L28 ${cordHeight + 88} M30.5 ${cordHeight + 64} L31.5 ${cordHeight + 84}`}
        stroke="#DC2626"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

interface Snowflake {
  x: number;
  y: number;
  r: number;
  vy: number;
  swayAmp: number;
  swaySpeed: number;
  swayPhase: number;
  alpha: number;
  crystal: boolean;
  rot: number;
  rotSpeed: number;
}

function createSnowflake(width: number, height: number, isDark: boolean, randomY: boolean): Snowflake {
  // Ở Giáng Sinh Sáng ưu tiên rơi 2 bên lề để không làm rối vùng nội dung giữa
  let x = Math.random() * width;
  if (!isDark && width >= 768) {
    const side = Math.random() < 0.5 ? 0 : 1;
    const band = Math.max(120, width * 0.22);
    x = side === 0 ? Math.random() * band : width - Math.random() * band;
  }
  const crystal = Math.random() < (isDark ? 0.45 : 0.6);
  return {
    x,
    y: randomY ? Math.random() * height : -12 - Math.random() * 40,
    r: crystal ? 3.6 + Math.random() * 3 : 1.2 + Math.random() * 1.8,
    vy: 0.32 + Math.random() * 0.5,
    swayAmp: 0.25 + Math.random() * 0.45,
    swaySpeed: 0.006 + Math.random() * 0.01,
    swayPhase: Math.random() * Math.PI * 2,
    alpha: isDark ? 0.45 + Math.random() * 0.4 : 0.55 + Math.random() * 0.3,
    crystal,
    rot: Math.random() * Math.PI,
    rotSpeed: (Math.random() - 0.5) * 0.01,
  };
}

/** Tuyết rơi nhẹ bằng Canvas (tự dừng khi ẩn tab, tôn trọng reduced-motion) */
function FallingSnowCanvas({ isDark }: { isDark: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (reducedMotion.matches) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();

    const desiredCount = () => (width < 768 ? 9 : 22);
    const flakes: Snowflake[] = Array.from({ length: desiredCount() }, () =>
      createSnowflake(width, height, isDark, true),
    );

    // Giáng Sinh Sáng: be / xám băng nhạt dịu trên nền kem; Giáng Sinh Tối: trắng trong mờ
    const flakeColor = isDark ? '255, 255, 255' : '176, 186, 190';
    const crystalStroke = isDark ? '236, 253, 245' : '158, 170, 176';

    let rafId = 0;
    let paused = document.hidden;
    let lastTime = performance.now();

    const drawFlake = (f: Snowflake) => {
      ctx.save();
      ctx.globalAlpha = f.alpha;
      ctx.translate(f.x, f.y);
      if (f.crystal) {
        ctx.rotate(f.rot);
        ctx.strokeStyle = `rgba(${crystalStroke}, 1)`;
        ctx.lineWidth = 1;
        ctx.lineCap = 'round';
        for (let i = 0; i < 3; i++) {
          ctx.rotate(Math.PI / 3);
          ctx.beginPath();
          ctx.moveTo(-f.r, 0);
          ctx.lineTo(f.r, 0);
          // nhánh nhỏ 2 đầu
          ctx.moveTo(f.r * 0.55, 0);
          ctx.lineTo(f.r * 0.8, f.r * 0.22);
          ctx.moveTo(f.r * 0.55, 0);
          ctx.lineTo(f.r * 0.8, -f.r * 0.22);
          ctx.moveTo(-f.r * 0.55, 0);
          ctx.lineTo(-f.r * 0.8, f.r * 0.22);
          ctx.moveTo(-f.r * 0.55, 0);
          ctx.lineTo(-f.r * 0.8, -f.r * 0.22);
          ctx.stroke();
        }
      } else {
        ctx.fillStyle = `rgba(${flakeColor}, 1)`;
        ctx.beginPath();
        ctx.arc(0, 0, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    const tick = (now: number) => {
      if (paused) return;
      const dt = Math.min((now - lastTime) / 16.67, 2.2);
      lastTime = now;

      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        f.swayPhase += f.swaySpeed * dt;
        f.rot += f.rotSpeed * dt;
        f.x += Math.sin(f.swayPhase) * f.swayAmp * dt;
        f.y += f.vy * dt;

        if (f.y > height + 16) {
          flakes[i] = createSnowflake(width, height, isDark, false);
        }
        drawFlake(f);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    const handleVisibility = () => {
      paused = document.hidden;
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (!paused) {
        lastTime = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const handleResize = () => {
      resize();
      const desired = desiredCount();
      while (flakes.length < desired) {
        flakes.push(createSnowflake(width, height, isDark, true));
      }
      if (flakes.length > desired) {
        flakes.length = desired;
      }
    };

    if (!paused) {
      rafId = window.requestAnimationFrame(tick);
    }

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('resize', handleResize);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('resize', handleResize);
    };
  }, [isDark]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[6] select-none"
    />
  );
}

/** Một chùm lá kim thông dọc theo 1 nhánh (vẽ các nét kim xiên 2 bên) */
function PineNeedles({
  d,
  points,
  color,
  shade,
  len = 13,
}: {
  d: string;
  points: Array<[number, number, number]>;
  color: string;
  shade: string;
  len?: number;
}) {
  return (
    <g>
      <path d={d} stroke={shade} strokeWidth="2.2" strokeLinecap="round" fill="none" />
      {points.map(([x, y, angle], idx) => {
        const rad = (angle * Math.PI) / 180;
        const l1 = len * (0.8 + ((idx * 37) % 10) / 40);
        const a1 = rad + 0.95;
        const a2 = rad - 0.95;
        return (
          <g key={idx} strokeLinecap="round">
            <line x1={x} y1={y} x2={x + Math.cos(a1) * l1} y2={y + Math.sin(a1) * l1} stroke={color} strokeWidth="1.6" />
            <line x1={x} y1={y} x2={x + Math.cos(a2) * l1} y2={y + Math.sin(a2) * l1} stroke={color} strokeWidth="1.6" />
            <line x1={x} y1={y} x2={x + Math.cos(a1 + 0.35) * l1 * 0.8} y2={y + Math.sin(a1 + 0.35) * l1 * 0.8} stroke={shade} strokeWidth="1.3" opacity="0.85" />
            <line x1={x} y1={y} x2={x + Math.cos(a2 - 0.35) * l1 * 0.8} y2={y + Math.sin(a2 - 0.35) * l1 * 0.8} stroke={shade} strokeWidth="1.3" opacity="0.85" />
          </g>
        );
      })}
    </g>
  );
}

/** Sinh các điểm mọc lá kim dọc theo đoạn thẳng từ (x1,y1) tới (x2,y2) */
function needlePointsAlong(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  count: number,
): Array<[number, number, number]> {
  const angle = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  return Array.from({ length: count }, (_, i) => {
    const t = (i + 0.5) / count;
    return [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, angle] as [number, number, number];
  });
}

/** Cành thông Giáng sinh vươn từ mép trên phải (Sáng: thông xanh + quả thông + nơ vàng; Tối: phủ sương bạc) */
function PineBranchSvg({ variant }: { variant: 'light' | 'dark' }) {
  const isDark = variant === 'dark';
  const twig = isDark ? '#3F5A4F' : '#5B3A24';
  const needle = isDark ? '#5E8A78' : '#2F7A4A';
  const needleShade = isDark ? '#3B6152' : '#1F5B35';
  const frost = '#DCEAE4';
  const berry = isDark ? '#EF4444' : '#C81E1E';
  const berryHi = '#FECACA';

  return (
    <svg
      viewBox="0 0 360 200"
      fill="none"
      aria-hidden="true"
      className="noel-branch-sway h-auto w-[140px] opacity-60 sm:w-[210px] sm:opacity-80 md:w-[275px] md:opacity-95 lg:w-[320px]"
    >
      {/* Cành gỗ chính & nhánh phụ */}
      <path d="M362 10 C318 24, 270 40, 220 52 C176 62, 132 60, 80 80" stroke={twig} strokeWidth="4" strokeLinecap="round" />
      <path d="M286 30 C270 56, 256 82, 236 108" stroke={twig} strokeWidth="2.6" strokeLinecap="round" />
      <path d="M200 56 C182 76, 164 92, 140 104" stroke={twig} strokeWidth="2.2" strokeLinecap="round" />
      <path d="M330 18 C322 46, 316 70, 304 96" stroke={twig} strokeWidth="2.2" strokeLinecap="round" />

      {/* Lá kim thông */}
      <PineNeedles d="M360 11 L220 52" points={needlePointsAlong(356, 12, 224, 51, 14)} color={needle} shade={needleShade} len={15} />
      <PineNeedles d="M220 52 L84 79" points={needlePointsAlong(218, 53, 88, 78, 13)} color={needle} shade={needleShade} len={13} />
      <PineNeedles d="M286 30 L238 106" points={needlePointsAlong(284, 34, 240, 104, 8)} color={needle} shade={needleShade} len={12} />
      <PineNeedles d="M200 56 L142 103" points={needlePointsAlong(198, 59, 144, 101, 7)} color={needle} shade={needleShade} len={11} />
      <PineNeedles d="M330 18 L305 95" points={needlePointsAlong(329, 22, 306, 92, 7)} color={needle} shade={needleShade} len={11} />

      {/* Sương bạc phủ đầu lá (Giáng Sinh Tối) */}
      {isDark && (
        <g fill={frost} opacity="0.75">
          {[
            [340, 10], [312, 22], [284, 28], [258, 38], [230, 46], [204, 52], [176, 58],
            [150, 62], [122, 68], [98, 74], [292, 50], [270, 78], [250, 98], [186, 74],
            [160, 92], [326, 40], [318, 66], [310, 86],
          ].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={i % 3 === 0 ? 2 : 1.4} />
          ))}
        </g>
      )}

      {/* Quả thông nâu (Giáng Sinh Sáng) */}
      {!isDark && (
        <g>
          <g transform="translate(238 112) rotate(14)">
            <ellipse cx="0" cy="0" rx="7" ry="11" fill="#7C4A26" />
            <path d="M-6 -4 Q0 -1 6 -4 M-6.5 1 Q0 4 6.5 1 M-5.5 6 Q0 8.5 5.5 6" stroke="#A0673A" strokeWidth="1.2" fill="none" />
          </g>
          <g transform="translate(142 108) rotate(-10)">
            <ellipse cx="0" cy="0" rx="6" ry="9.5" fill="#7C4A26" />
            <path d="M-5 -3 Q0 0 5 -3 M-5.5 2 Q0 4.5 5.5 2" stroke="#A0673A" strokeWidth="1.1" fill="none" />
          </g>
        </g>
      )}

      {/* Quả tầm gửi đỏ */}
      <g>
        {[
          [252, 60, 5.2], [262, 66, 4.6], [248, 70, 4.2],
          [170, 70, 4.6], [178, 78, 4], [304, 100, 4.6], [296, 106, 4],
        ].map(([cx, cy, r], i) => (
          <g key={i}>
            <circle cx={cx} cy={cy} r={r} fill={berry} />
            <circle cx={cx - r * 0.35} cy={cy - r * 0.35} r={r * 0.28} fill={berryHi} opacity="0.8" />
          </g>
        ))}
      </g>

      {/* Nơ vàng nhỏ (Giáng Sinh Sáng) */}
      {!isDark && (
        <g transform="translate(222 50)">
          <path d="M0 0 C-10 -9, -18 -4, -15 3 C-12 9, -5 5, 0 0 Z" fill="#EAB308" stroke="#A16207" strokeWidth="0.9" />
          <path d="M0 0 C10 -9, 18 -4, 15 3 C12 9, 5 5, 0 0 Z" fill="#EAB308" stroke="#A16207" strokeWidth="0.9" />
          <path d="M-1 1 L-6 16 M1 1 L7 15" stroke="#CA8A04" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="0" cy="0.5" r="2.6" fill="#CA8A04" />
        </g>
      )}
    </svg>
  );
}

/**
 * Lớp trang trí lễ hội siêu nhẹ (SVG góc màn hình + Canvas hoa rơi / tuyết rơi).
 * - Hoàn toàn `pointer-events: none` & `aria-hidden="true"`.
 * - Không render gì khi đang ở theme Sáng / Tối / Cyber.
 */
export function FestiveOverlay() {
  const { theme, festiveEffects } = useTheme();
  const isTetLight = theme === 'tet-light';
  const isTetDark = theme === 'tet-dark';
  const isNoelLight = theme === 'noel-light';
  const isNoelDark = theme === 'noel-dark';

  if (isNoelLight || isNoelDark) {
    return (
      <>
        {/* Cành thông góc trên phải ngay dưới Navbar (z-[5] nằm dưới nội dung <main z-10>) */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 top-[60px] z-[5] select-none overflow-x-clip"
        >
          <div className="absolute right-0 top-0">
            <PineBranchSvg variant={isNoelDark ? 'dark' : 'light'} />
          </div>
        </div>

        {/* Hiệu ứng tuyết rơi Canvas (chỉ chạy khi người dùng bật trong menu Theme) */}
        {festiveEffects && <FallingSnowCanvas isDark={isNoelDark} />}
      </>
    );
  }

  if (!isTetLight && !isTetDark) return null;

  return (
    <>
      {/* Trang trí góc màn hình ngay dưới Navbar (z-[5] dưới nút/chữ <main z-10> nên không bao giờ che nội dung) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-[60px] z-[5] select-none overflow-x-clip"
      >
        {/* Góc trên bên phải: Cành hoa đào (Tết Sáng) hoặc hoa mai (Tết Tối) */}
        <div className="absolute right-0 top-0">
          <BlossomBranchSvg variant={isTetDark ? 'apricot' : 'peach'} />
        </div>

        {/* Góc trên bên trái + đèn lồng nhỏ bên phải (riêng Tết Tối) */}
        {isTetDark && (
          <>
            <div className="absolute left-1.5 top-0 flex origin-top-left scale-[0.7] items-start gap-1 opacity-60 sm:left-4 sm:scale-[0.85] sm:opacity-85 md:scale-100 md:opacity-95">
              <LanternSvg cordHeight={42} scale={1.04} className="tet-lantern-sway-a drop-shadow-[0_6px_16px_rgba(220,38,38,0.45)]" />
              <LanternSvg cordHeight={20} scale={0.76} className="tet-lantern-sway-b drop-shadow-[0_4px_12px_rgba(220,38,38,0.4)]" />
            </div>

            <div className="absolute right-[210px] top-0 hidden md:block lg:right-[265px]">
              <LanternSvg cordHeight={18} scale={0.72} className="tet-lantern-sway-c opacity-90 drop-shadow-[0_4px_12px_rgba(220,38,38,0.4)]" />
            </div>
          </>
        )}
      </div>

      {/* Hiệu ứng cánh hoa rơi Canvas (chỉ chạy khi người dùng bật trong menu Theme) */}
      {festiveEffects && <FallingPetalsCanvas isDark={isTetDark} />}
    </>
  );
}
