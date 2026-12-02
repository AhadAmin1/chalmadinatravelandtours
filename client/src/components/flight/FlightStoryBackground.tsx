import { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);

interface FlightStoryConfig {
  originCode?: string;
  originCity?: string;
  destinationCode?: string;
  destinationCity?: string;
  cruiseAltitude?: string;
  flightLabel?: string;
}

interface FlightStoryBackgroundProps {
  config?: FlightStoryConfig;
}

function getViewportCurvePoint(t: number, width: number, height: number) {
  const p0 = { x: width * 0.06, y: height * 0.74 };
  const p1 = { x: width * 0.34, y: height * 0.18 };
  const p2 = { x: width * 0.68, y: height * 0.24 };
  const p3 = { x: width * 0.88, y: height * 0.68 };

  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;

  const x = uuu * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + ttt * p3.x;
  const y = uuu * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + ttt * p3.y;

  // Derivative for natural pitch angle (clamped smoothly; never spins)
  const dx =
    3 * uu * (p1.x - p0.x) +
    6 * u * t * (p2.x - p1.x) +
    3 * tt * (p3.x - p2.x);
  const dy =
    3 * uu * (p1.y - p0.y) +
    6 * u * t * (p2.y - p1.y) +
    3 * tt * (p3.y - p2.y);

  const rawDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
  const pitch = Math.max(-14, Math.min(11, rawDeg * 0.55));
  const scale = 0.72 + Math.sin(t * Math.PI) * 0.34;

  return { x, y, pitch, scale, p0, p1, p2, p3 };
}

function VolumetricCloud({ className = '', scale = 1 }: { className?: string; scale?: number }) {
  return (
    <div
      className={`pointer-events-none select-none ${className}`}
      style={{ transform: `scale(${scale})` }}
    >
      <div className="relative w-64 h-28">
        <div className="cloud-puff absolute left-4 bottom-2 w-28 h-16 rounded-full bg-white/75" />
        <div className="cloud-puff absolute left-14 bottom-5 w-32 h-22 rounded-full bg-white/85" />
        <div className="cloud-puff absolute left-28 bottom-3 w-28 h-18 rounded-full bg-white/70" />
        <div className="cloud-puff absolute left-10 bottom-0 w-44 h-12 rounded-full bg-white/65" />
      </div>
    </div>
  );
}

export function FlightStoryBackground({ config }: FlightStoryBackgroundProps) {
  const originCode = config?.originCode || 'KHI';
  const originCity = config?.originCity || 'Karachi';
  const destinationCode = config?.destinationCode || 'MED';
  const destinationCity = config?.destinationCity || 'Madinah';
  const maxAlt = Number(String(config?.cruiseAltitude || '38000').replace(/\D/g, '')) || 38000;

  const [progress, setProgress] = useState(0);
  const [viewport, setViewport] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1440,
    height: typeof window !== 'undefined' ? window.innerHeight : 900,
  }));

  const [lowPowerMode, setLowPowerMode] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  const planeRef = useRef<HTMLDivElement>(null);
  const contrailRef = useRef<HTMLDivElement>(null);
  const routePathRef = useRef<SVGPathElement>(null);
  const dayLayerRef = useRef<HTMLDivElement>(null);
  const sunsetLayerRef = useRef<HTMLDivElement>(null);
  const nightLayerRef = useRef<HTMLDivElement>(null);
  const sunRef = useRef<HTMLDivElement>(null);
  const moonStarsRef = useRef<HTMLDivElement>(null);
  const cloudsFarRef = useRef<HTMLDivElement>(null);
  const cloudsMidRef = useRef<HTMLDivElement>(null);
  const cloudsNearRef = useRef<HTMLDivElement>(null);
  const dunesFarRef = useRef<SVGSVGElement>(null);
  const dunesNearRef = useRef<SVGSVGElement>(null);
  const nabawiRef = useRef<HTMLDivElement>(null);

  // Detect device capabilities & reduced motion + debounced resize
  useEffect(() => {
    const checkEnv = () => {
      const mobile = window.innerWidth < 768;
      const cores = navigator.hardwareConcurrency || 8;
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      setLowPowerMode(mobile || cores <= 4);
      setReducedMotion(reduced);
      setViewport({ width: window.innerWidth, height: window.innerHeight });
    };

    checkEnv();

    let resizeTimer = 0;
    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        checkEnv();
        ScrollTrigger.refresh();
      }, 180);
    };

    window.addEventListener('resize', onResize, { passive: true });
    return () => {
      window.removeEventListener('resize', onResize);
      window.clearTimeout(resizeTimer);
    };
  }, []);

  // Initialize Lenis smooth scroll (disabled on small mobile / low-power / reduced motion) + GSAP ScrollTrigger scrub
  useEffect(() => {
    if (reducedMotion) {
      setProgress(0.85);
      return;
    }

    let lenis: Lenis | null = null;
    let rafCallback: ((time: number) => void) | null = null;

    if (!lowPowerMode) {
      lenis = new Lenis({
        duration: 1.15,
        smoothWheel: true,
        touchMultiplier: 1.5,
      });

      lenis.on('scroll', ScrollTrigger.update);
      rafCallback = (time: number) => {
        lenis?.raf(time * 1000);
      };
      gsap.ticker.add(rafCallback);
      gsap.ticker.lagSmoothing(0);
    }

    const proxy = { t: 0 };
    const ctx = gsap.context(() => {
      const trigger = ScrollTrigger.create({
        trigger: document.documentElement,
        start: 'top top',
        end: 'bottom bottom',
        scrub: 0.9,
        onUpdate: (self) => {
          proxy.t = self.progress;
          setProgress(self.progress);

          const p = self.progress;
          // Sky transitions: Dawn (0..0.28) -> Day (0.28..0.58) -> Sunset (0.58..0.82) -> Night (0.82..1)
          const dayOp = p < 0.2 ? p / 0.2 : p < 0.55 ? 1 : Math.max(0, 1 - (p - 0.55) / 0.18);
          const sunsetOp = p < 0.45 ? 0 : p < 0.68 ? (p - 0.45) / 0.23 : Math.max(0, 1 - (p - 0.68) / 0.18);
          const nightOp = p < 0.68 ? 0 : Math.min(1, (p - 0.68) / 0.22);

          if (dayLayerRef.current) dayLayerRef.current.style.opacity = String(dayOp);
          if (sunsetLayerRef.current) sunsetLayerRef.current.style.opacity = String(sunsetOp);
          if (nightLayerRef.current) nightLayerRef.current.style.opacity = String(nightOp);

          // Sun parabolic arc across sky & fade as it sets
          if (sunRef.current) {
            const sunX = viewport.width * (0.12 + p * 0.72);
            const sunY = viewport.height * (0.68 - Math.sin(Math.min(1, p / 0.85) * Math.PI) * 0.52);
            const sunOpacity = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.12) : 0.95;
            sunRef.current.style.transform = `translate3d(${sunX}px, ${sunY}px, 0)`;
            sunRef.current.style.opacity = String(sunOpacity);
          }

          // Moon & stars appear at night
          if (moonStarsRef.current) {
            moonStarsRef.current.style.opacity = String(nightOp);
          }

          // 3 parallax cloud layers
          if (cloudsFarRef.current) {
            cloudsFarRef.current.style.transform = `translate3d(${-p * 80}px, 0, 0)`;
            cloudsFarRef.current.style.opacity = String(Math.max(0.15, 0.55 - nightOp * 0.35));
          }
          if (cloudsMidRef.current) {
            cloudsMidRef.current.style.transform = `translate3d(${-p * 170}px, 0, 0)`;
            cloudsMidRef.current.style.opacity = String(Math.max(0.12, 0.75 - nightOp * 0.5));
          }
          if (cloudsNearRef.current) {
            cloudsNearRef.current.style.transform = `translate3d(${-p * 280}px, 0, 0)`;
            cloudsNearRef.current.style.opacity = String(Math.max(0.1, 0.85 - nightOp * 0.6));
          }

          // Layered mountains and desert dunes parallax
          if (dunesFarRef.current) {
            dunesFarRef.current.style.transform = `translate3d(${-p * 65}px, 0, 0)`;
          }
          if (dunesNearRef.current) {
            dunesNearRef.current.style.transform = `translate3d(${-p * 140}px, 0, 0)`;
          }

          // Airplane movement along viewport Bezier path
          const pt = getViewportCurvePoint(p, viewport.width, viewport.height);
          if (planeRef.current) {
            planeRef.current.style.transform = `translate3d(${pt.x}px, ${pt.y}px, 0) translate(-50%, -50%) rotate(${pt.pitch}deg) scale(${pt.scale})`;
          }
          if (contrailRef.current) {
            const trailOpacity = Math.max(0.15, Math.sin(p * Math.PI) * 0.85);
            contrailRef.current.style.transform = `translate3d(${pt.x - 30}px, ${pt.y}px, 0) translate(-100%, -50%) rotate(${pt.pitch}deg)`;
            contrailRef.current.style.opacity = String(trailOpacity);
          }

          // Progressive dotted flight route draw
          if (routePathRef.current) {
            const length = routePathRef.current.getTotalLength();
            routePathRef.current.style.strokeDasharray = `${length}`;
            routePathRef.current.style.strokeDashoffset = `${length * (1 - p)}`;
          }

          // Masjid al-Nabawi arrival glow near footer
          if (nabawiRef.current) {
            const arrivalOp = p < 0.7 ? 0 : Math.min(1, (p - 0.7) / 0.24);
            nabawiRef.current.style.opacity = String(arrivalOp);
            nabawiRef.current.style.transform = `translate3d(0, ${(1 - arrivalOp) * 32}px, 0)`;
          }
        },
      });

      return () => {
        trigger.kill();
      };
    });

    return () => {
      ctx.revert();
      if (rafCallback) {
        gsap.ticker.remove(rafCallback);
      }
      if (lenis) {
        lenis.destroy();
      }
    };
  }, [lowPowerMode, reducedMotion, viewport.height, viewport.width]);

  const routeGeometry = useMemo(() => {
    const sample = getViewportCurvePoint(0, viewport.width, viewport.height);
    const d = `M ${sample.p0.x} ${sample.p0.y} C ${sample.p1.x} ${sample.p1.y}, ${sample.p2.x} ${sample.p2.y}, ${sample.p3.x} ${sample.p3.y}`;
    return { d, p0: sample.p0, p3: sample.p3 };
  }, [viewport.height, viewport.width]);

  const currentAltitude = Math.round(Math.sin(progress * Math.PI) * maxAlt);
  const progressPct = Math.round(progress * 100);

  return (
    <>
      {/* Fixed full-page scenic flight backdrop (strictly pointer-events-none, behind content) */}
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none z-0 overflow-hidden select-none"
      >
        {/* Base Dawn Sky */}
        <div
          className="absolute inset-0"
          style={{
            background: 'linear-gradient(180deg, #1E3A5F 0%, #7EA6C4 38%, #F4B988 78%, #FBE7CE 100%)',
          }}
        />
        {/* Day Sky Crossfade */}
        <div
          ref={dayLayerRef}
          className="absolute inset-0 opacity-0"
          style={{
            background: 'linear-gradient(180deg, #195E92 0%, #63B3DF 46%, #BFE4F8 86%, #EDF7FC 100%)',
          }}
        />
        {/* Sunset Sky Crossfade */}
        <div
          ref={sunsetLayerRef}
          className="absolute inset-0 opacity-0"
          style={{
            background: 'linear-gradient(180deg, #1F2248 0%, #7F3C5A 42%, #D46C4E 74%, #F7B76B 100%)',
          }}
        />
        {/* Night Sky Crossfade */}
        <div
          ref={nightLayerRef}
          className="absolute inset-0 opacity-0"
          style={{
            background: 'linear-gradient(180deg, #040919 0%, #091533 48%, #102448 84%, #163356 100%)',
          }}
        />

        {/* Sun Traveling Arc */}
        <div
          ref={sunRef}
          className="absolute top-0 left-0 w-24 h-24 -ml-12 -mt-12 rounded-full"
          style={{
            background: 'radial-gradient(circle, #FFF8DC 0%, #FCD34D 38%, rgba(245, 158, 11, 0) 74%)',
            boxShadow: '0 0 80px 24px rgba(251, 191, 36, 0.32)',
          }}
        />

        {/* Crescent Moon & Night Stars */}
        <div ref={moonStarsRef} className="absolute inset-0 opacity-0">
          <svg className="w-full h-full" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice">
            {[
              [140, 120, 1.5], [260, 85, 1.2], [410, 165, 1.8], [560, 95, 1.1], [720, 140, 1.6],
              [890, 80, 1.4], [1040, 170, 2], [1180, 110, 1.3], [1310, 195, 1.7], [330, 240, 1.2],
              [640, 230, 1.3], [960, 250, 1.5], [1230, 265, 1.1],
            ].map(([cx, cy, r], i) => (
              <circle key={i} cx={cx} cy={cy} r={r} fill="#FFF7D6" opacity={0.75} />
            ))}
            {/* Crescent Moon */}
            <g transform="translate(1190, 115)">
              <circle cx="0" cy="0" r="22" fill="#FDE68A" opacity="0.22" />
              <path
                d="M6 -14 A15 15 0 1 0 6 14 A12 12 0 1 1 6 -14 Z"
                fill="#FEF3C7"
              />
            </g>
          </svg>
        </div>

        {/* 3 Volumetric Parallax Cloud Layers */}
        <div ref={cloudsFarRef} className="absolute inset-x-0 top-16 opacity-50">
          <VolumetricCloud className="absolute left-[12%] top-6" scale={0.55} />
          <VolumetricCloud className="absolute left-[54%] top-14" scale={0.5} />
          {!lowPowerMode ? <VolumetricCloud className="absolute left-[84%] top-4" scale={0.6} /> : null}
        </div>

        <div ref={cloudsMidRef} className="absolute inset-x-0 top-24 opacity-70">
          <VolumetricCloud className="absolute left-[22%] top-20" scale={0.85} />
          {!lowPowerMode ? <VolumetricCloud className="absolute left-[68%] top-28" scale={0.9} /> : null}
        </div>

        {!lowPowerMode ? (
          <div ref={cloudsNearRef} className="absolute inset-x-0 top-36 opacity-80">
            <VolumetricCloud className="absolute left-[40%] top-24" scale={1.15} />
            <VolumetricCloud className="absolute left-[88%] top-12" scale={1.1} />
          </div>
        ) : null}

        {/* Dotted Geodesic Flight Route Line (KHI -> MED) */}
        <svg className="absolute inset-0 w-full h-full" aria-hidden="true">
          <path
            d={routeGeometry.d}
            fill="none"
            stroke="rgba(255,255,255,0.22)"
            strokeWidth="1.5"
            strokeDasharray="6 8"
          />
          <path
            ref={routePathRef}
            d={routeGeometry.d}
            fill="none"
            stroke="#C9A227"
            strokeOpacity="0.65"
            strokeWidth="2"
          />
          <circle cx={routeGeometry.p0.x} cy={routeGeometry.p0.y} r="4" fill="#C9A227" opacity="0.7" />
          <circle cx={routeGeometry.p3.x} cy={routeGeometry.p3.y} r="4" fill="#10B981" opacity="0.8" />
        </svg>

        {/* Soft Blurred Vapor Contrail Trailing Behind Airliner */}
        <div
          ref={contrailRef}
          className="contrail-glow absolute top-0 left-0 w-44 h-2.5 origin-right"
          style={{
            background: 'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.45) 55%, rgba(255,255,255,0.88) 100%)',
            borderRadius: '999px',
          }}
        />

        {/* Detailed Side-View Commercial Airliner (Emerald Tail + Gold Stripe) */}
        <div ref={planeRef} className="absolute top-0 left-0 w-28 sm:w-36 h-14">
          <svg viewBox="0 0 220 84" className="w-full h-full drop-shadow-[0_10px_14px_rgba(11,23,54,0.25)]">
            <defs>
              <linearGradient id="fuselageGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="60%" stopColor="#E5ECF3" />
                <stop offset="100%" stopColor="#9FB2C8" />
              </linearGradient>
              <linearGradient id="tailGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#146C43" />
                <stop offset="100%" stopColor="#0B3B24" />
              </linearGradient>
            </defs>
            {/* Vertical Tail Fin in Emerald + Gold Stripe */}
            <path d="M26 42 L8 10 L32 10 L56 42 Z" fill="url(#tailGrad)" />
            <path d="M16 14 L25 14 L46 42 L38 42 Z" fill="#C9A227" />
            {/* Horizontal Rear Stabilizer */}
            <path d="M12 46 L42 44 L36 52 L10 50 Z" fill="#CBD5E1" />
            {/* Main Fuselage */}
            <path
              d="M22 44 C22 37, 45 36, 95 36 L176 36 C198 36, 212 43, 214 48 C214 52, 198 56, 174 56 L58 56 C38 56, 22 52, 22 44 Z"
              fill="url(#fuselageGrad)"
            />
            {/* Emerald Underbelly Accent */}
            <path d="M46 53 L188 53 C180 55, 168 56, 152 56 L60 56 C52 56, 48 55, 46 53 Z" fill="#0F5132" />
            {/* Cockpit Windows */}
            <path d="M188 40 L201 44 L189 45 Z" fill="#0F172A" />
            {/* Passenger Windows Row */}
            {Array.from({ length: 16 }).map((_, idx) => (
              <rect
                key={idx}
                x={62 + idx * 7.2}
                y={41.5}
                width="3.6"
                height="2.8"
                rx="1.2"
                fill="#1E293B"
                opacity="0.82"
              />
            ))}
            {/* Swept Main Wing */}
            <path d="M96 47 L134 47 L88 67 L74 67 Z" fill="#DDE6F0" stroke="#94A3B8" strokeWidth="0.6" />
            {/* Underwing Turbofan Engine */}
            <rect x="108" y="54" width="22" height="9" rx="4" fill="#E2E8F0" stroke="#64748B" strokeWidth="0.7" />
            <rect x="125" y="54.8" width="5" height="7.4" rx="1.5" fill="#1E293B" />
          </svg>
        </div>

        {/* Far Mountains + Near Desert Dunes Parallax Horizon */}
        <svg
          ref={dunesFarRef}
          viewBox="0 0 1600 220"
          preserveAspectRatio="none"
          className="absolute bottom-0 left-0 w-[115%] h-40 sm:h-52 opacity-65"
        >
          <path
            d="M0 180 L160 110 L320 155 L520 85 L720 148 L940 96 L1160 150 L1380 92 L1600 140 L1600 220 L0 220 Z"
            fill="#6A5A4F"
            opacity="0.45"
          />
        </svg>
        <svg
          ref={dunesNearRef}
          viewBox="0 0 1600 180"
          preserveAspectRatio="none"
          className="absolute bottom-0 left-0 w-[120%] h-28 sm:h-40 opacity-80"
        >
          <path
            d="M0 120 Q220 70 440 125 T880 115 T1320 125 T1600 105 L1600 180 L0 180 Z"
            fill="#C79F6A"
            opacity="0.42"
          />
        </svg>

        {/* Masjid al-Nabawi Night Skyline Arrival (Near Footer) */}
        <div
          ref={nabawiRef}
          className="absolute bottom-0 right-0 w-full max-w-4xl h-64 sm:h-80 opacity-0"
        >
          {/* Warm Sanctuary Backglow */}
          <div
            className="absolute bottom-6 right-12 w-96 h-56 rounded-full"
            style={{
              background: 'radial-gradient(circle, rgba(201,162,39,0.42) 0%, rgba(15,81,50,0.28) 45%, rgba(0,0,0,0) 75%)',
              filter: 'blur(26px)',
            }}
          />
          <svg viewBox="0 0 900 260" className="w-full h-full" preserveAspectRatio="xMaxYMax meet">
            {/* Minaret Left */}
            <rect x="210" y="72" width="20" height="188" fill="#1C2E4A" />
            <rect x="205" y="128" width="30" height="8" rx="2" fill="#C9A227" />
            <rect x="207" y="88" width="26" height="6" rx="2" fill="#C9A227" />
            <path d="M210 72 L220 42 L230 72 Z" fill="#EAB308" />
            <circle cx="220" cy="36" r="3" fill="#FDE68A" />

            {/* Minaret Center-Left */}
            <rect x="360" y="54" width="24" height="206" fill="#182A44" />
            <rect x="354" y="114" width="36" height="8" rx="2" fill="#C9A227" />
            <rect x="357" y="72" width="30" height="6" rx="2" fill="#C9A227" />
            <path d="M360 54 L372 22 L384 54 Z" fill="#FACC15" />
            <circle cx="372" cy="17" r="3.5" fill="#FEF08A" />

            {/* Iconic Emerald Green Dome */}
            <path d="M445 170 C445 108, 565 108, 565 170 Z" fill="#0F5132" stroke="#C9A227" strokeWidth="2" />
            <rect x="503" y="96" width="4" height="18" fill="#C9A227" />
            <circle cx="505" cy="94" r="4" fill="#FDE047" />

            {/* Sanctuary Arcade & Glowing Arched Windows */}
            <rect x="180" y="170" width="660" height="90" fill="#12213B" />
            <rect x="180" y="170" width="660" height="4" fill="#C9A227" opacity="0.65" />
            {Array.from({ length: 14 }).map((_, idx) => (
              <path
                key={idx}
                d={`M${205 + idx * 44} 230 V200 C${205 + idx * 44} 186, ${225 + idx * 44} 186, ${225 + idx * 44} 200 V230 Z`}
                fill="#FDE68A"
                opacity="0.72"
              />
            ))}

            {/* Tall Right Minaret */}
            <rect x="740" y="42" width="26" height="218" fill="#182A44" />
            <rect x="733" y="106" width="40" height="9" rx="2" fill="#C9A227" />
            <rect x="736" y="64" width="34" height="6" rx="2" fill="#C9A227" />
            <path d="M740 42 L753 10 L766 42 Z" fill="#FACC15" />
            <circle cx="753" cy="6" r="3.5" fill="#FEF08A" />
          </svg>
        </div>
      </div>

      {/* Compact Non-Blocking Flight HUD (hidden on very small phones to stay well below mobile sticky cap) */}
      <div
        aria-hidden="true"
        className="hidden sm:flex fixed top-[74px] right-5 z-20 pointer-events-none items-center gap-4 px-3.5 py-2 rounded-lg bg-[#0B1736]/80 backdrop-blur-md border border-[#C9A227]/30 text-[#FAF8F3] text-xs font-mono-hud shadow-sm"
      >
        <span className="font-semibold tracking-wider text-[#FDE68A]">
          {originCode} → {destinationCode}
        </span>
        <div className="w-20 h-1.5 rounded-full bg-white/15 overflow-hidden">
          <div
            className="h-full bg-[#C9A227] transition-transform duration-75 origin-left"
            style={{ transform: `scaleX(${Math.max(0.05, progress)})` }}
          />
        </div>
        <span className="text-[11px] text-white/85 tabular-nums">
          ALT {currentAltitude.toLocaleString('en-US')} FT · {progressPct}%
        </span>
        <span className="hidden lg:inline text-[11px] text-white/65">
          {originCity} to {destinationCity}
        </span>
      </div>
    </>
  );
}
