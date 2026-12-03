import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Gauge, Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { usePreferences } from '../context/PreferencesContext';

const HIGH_SCORE_KEY = 'queueless_arcade_highscore_v1';
const W = 720;
const H = 300;

interface Hazard {
  id: number;
  x: number;
  y: number;
  kind: 'barrier' | 'gem' | 'star';
  size: number;
  speed: number;
  drift: number;
}

interface GameModel {
  playerX: number;
  hazards: Hazard[];
  score: number;
  lives: number;
  gems: number;
  stars: number;
  elapsed: number;
  spawnIn: number;
  nextId: number;
  over: boolean;
  paused: boolean;
  flash: number;
}

function freshGame(): GameModel {
  return {
    playerX: W / 2,
    hazards: [],
    score: 0,
    lives: 3,
    gems: 0,
    stars: 0,
    elapsed: 0,
    spawnIn: 0.5,
    nextId: 1,
    over: false,
    paused: false,
    flash: 0,
  };
}

function readHighScore(): number {
  try {
    const raw = window.localStorage.getItem(HIGH_SCORE_KEY);
    const value = raw ? Number(raw) : 0;
    return Number.isFinite(value) ? value : 0;
  } catch {
    return 0;
  }
}

export function WaitRoomArcade({
  ready = false,
  tokenNumber,
}: {
  ready?: boolean;
  tokenNumber?: string | null;
}) {
  const { prefs, updatePrefs, playAlertChime } = usePreferences();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const modelRef = useRef<GameModel>(freshGame());
  const moveRef = useRef(0);
  const rafRef = useRef(0);
  const chimeRef = useRef(playAlertChime);
  chimeRef.current = playAlertChime;

  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [paused, setPaused] = useState(false);
  const [over, setOver] = useState(false);
  const [highScore, setHighScore] = useState(readHighScore);
  const [gems, setGems] = useState(0);
  const [stars, setStars] = useState(0);
  const [readyBanner, setReadyBanner] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let last = performance.now();

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const m = modelRef.current;

      if (!m.paused && !m.over) {
        m.elapsed += dt;
        m.playerX += moveRef.current * 420 * dt;
        m.playerX = Math.max(42, Math.min(W - 42, m.playerX));
        m.spawnIn -= dt;
        if (m.flash > 0) m.flash = Math.max(0, m.flash - dt * 2.5);

        if (m.spawnIn <= 0) {
          m.spawnIn = Math.max(0.34, 0.9 - m.elapsed * 0.022);
          const roll = Math.random();
          const kind: Hazard['kind'] =
            roll < 0.6 ? 'barrier' : roll < 0.82 ? 'gem' : 'star';
          m.hazards.push({
            id: m.nextId++,
            x: 48 + Math.random() * (W - 96),
            y: -26,
            kind,
            size: kind === 'barrier' ? 46 : 20,
            speed: (kind === 'barrier' ? 132 : 108) + m.elapsed * 4.2,
            drift: (Math.random() - 0.5) * 34,
          });
        }

        const playerTop = H - 66;
        m.hazards.forEach((hazard) => {
          hazard.y += hazard.speed * dt;
          hazard.x += hazard.drift * dt;
          const hitVertical =
            hazard.y + hazard.size / 2 > playerTop &&
            hazard.y - hazard.size / 2 < playerTop + 24;
          const hitHorizontal = Math.abs(hazard.x - m.playerX) < 34;
          if (hitVertical && hitHorizontal) {
            if (hazard.kind === 'barrier' && !hazard.drift) {
              // marker: handled below
            }
            if (hazard.kind === 'barrier') {
              if (!hazard.drift) {
                hazard.drift = 1;
                m.lives -= 1;
                m.flash = 1;
                if (m.lives <= 0) {
                  m.lives = 0;
                  m.over = true;
                  m.paused = false;
                  setOver(true);
                  setPaused(false);
                }
              }
            } else if (hazard.kind === 'gem') {
              if (!hazard.drift) {
                hazard.drift = 1;
                m.gems += 1;
                m.score += 60;
                setGems(m.gems);
              }
            } else if (!hazard.drift) {
              hazard.drift = 1;
              m.stars += 1;
              m.score += 140;
              setStars(m.stars);
            }
          }
        });
        if (m.hazards.length > 0)
          m.hazards = m.hazards.filter((hazard) => hazard.y < H + 40);
        m.score += dt * 6;
        setScore(Math.floor(m.score));
        setLives(m.lives);
      }

      // Draw
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, '#101426');
      grad.addColorStop(0.65, '#151A33');
      grad.addColorStop(1, '#191D3A');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      ctx.strokeStyle = 'rgba(255,255,255,0.045)';
      ctx.lineWidth = 1;
      for (let x = 0; x <= W; x += 48) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }
      for (let y = 0; y < H; y += 48) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }

      // lane glow
      ctx.strokeStyle = 'rgba(56,217,230,0.18)';
      ctx.setLineDash([8, 12]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(36, 0);
      ctx.lineTo(36, H);
      ctx.moveTo(W - 36, 0);
      ctx.lineTo(W - 36, H);
      ctx.stroke();
      ctx.setLineDash([]);

      m.hazards.forEach((hazard) => {
        if (hazard.drift === 1 && hazard.kind !== 'barrier') return;
        if (hazard.kind === 'barrier') {
          ctx.fillStyle = 'rgba(255,100,124,0.18)';
          ctx.strokeStyle = '#FF647C';
          ctx.lineWidth = 2;
          const bx = hazard.x - hazard.size / 2;
          const by = hazard.y - 12;
          ctx.beginPath();
          if (typeof ctx.roundRect === 'function') {
            ctx.roundRect(bx, by, hazard.size, 24, 6);
          } else {
            ctx.rect(bx, by, hazard.size, 24);
          }
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FFD9DE';
          ctx.font = 'bold 9px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText('WAIT', hazard.x, by + 15);
        } else if (hazard.kind === 'gem') {
          ctx.save();
          ctx.translate(hazard.x, hazard.y);
          ctx.rotate(Math.PI / 4);
          ctx.fillStyle = '#38D9E6';
          ctx.shadowColor = '#38D9E6';
          ctx.shadowBlur = 12;
          ctx.fillRect(-8, -8, 16, 16);
          ctx.restore();
        } else {
          ctx.save();
          ctx.translate(hazard.x, hazard.y);
          ctx.fillStyle = '#FFB84D';
          ctx.shadowColor = '#FFB84D';
          ctx.shadowBlur = 12;
          ctx.beginPath();
          for (let i = 0; i < 10; i += 1) {
            const radius = i % 2 === 0 ? 11 : 5;
            const angle = (Math.PI / 5) * i - Math.PI / 2;
            const px = Math.cos(angle) * radius;
            const py = Math.sin(angle) * radius;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      });

      // player hover pod
      const px = m.playerX;
      const py = H - 52;
      ctx.fillStyle = 'rgba(56,217,230,0.12)';
      ctx.beginPath();
      ctx.ellipse(px, py + 26, 30, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      const pod = ctx.createLinearGradient(px - 26, py - 14, px + 26, py + 14);
      pod.addColorStop(0, '#7857FF');
      pod.addColorStop(1, '#38D9E6');
      ctx.fillStyle = pod;
      ctx.shadowColor = '#7857FF';
      ctx.shadowBlur = 18;
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(px - 24, py - 10, 48, 22, 9);
      } else {
        ctx.rect(px - 24, py - 10, 48, 22);
      }
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#101426';
      ctx.beginPath();
      ctx.arc(px, py + 1, 5, 0, Math.PI * 2);
      ctx.fill();

      if (m.flash > 0) {
        ctx.fillStyle = `rgba(255,100,124,${0.32 * m.flash})`;
        ctx.fillRect(0, 0, W, H);
      }

      if (m.paused && !m.over) {
        ctx.fillStyle = 'rgba(16,20,38,0.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#E9E5FF';
        ctx.font = 'bold 16px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Paused — take your time', W / 2, H / 2 - 4);
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.font = '11px "Inter", sans-serif';
        ctx.fillText('Press Space or P to resume', W / 2, H / 2 + 20);
      }

      if (m.over) {
        ctx.fillStyle = 'rgba(16,20,38,0.8)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#38D9E6';
        ctx.font = 'bold 20px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Shift ended — nice run', W / 2, H / 2 - 12);
        ctx.fillStyle = '#E9E5FF';
        ctx.font = 'bold 13px "JetBrains Mono", monospace';
        ctx.fillText(`SCORE ${Math.floor(m.score)}`, W / 2, H / 2 + 16);
      }

      rafRef.current = requestAnimationFrame(draw);
    };

    rafRef.current = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafRef.current);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if (['arrowleft', 'arrowright', 'a', 'd', ' ', 'p'].includes(key)) {
        event.preventDefault();
      }
      if (key === 'arrowleft' || key === 'a') moveRef.current = -1;
      else if (key === 'arrowright' || key === 'd') moveRef.current = 1;
      else if (key === ' ' || key === 'p') togglePause();
    };
    const onUp = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if (['arrowleft', 'arrowright', 'a', 'd'].includes(key)) moveRef.current = 0;
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onUp);
    };
    // togglePause is stable through refs below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const m = modelRef.current;
    if (ready && !m.over && !m.paused) {
      m.paused = true;
      setPaused(true);
      setReadyBanner(true);
      chimeRef.current();
    }
    if (!ready) setReadyBanner(false);
  }, [ready]);

  const togglePause = () => {
    const m = modelRef.current;
    if (m.over) return;
    m.paused = !m.paused;
    setPaused(m.paused);
  };

  const restart = () => {
    modelRef.current = freshGame();
    moveRef.current = 0;
    setScore(0);
    setLives(3);
    setOver(false);
    setPaused(false);
    setGems(0);
    setStars(0);
  };

  useEffect(() => {
    if (over && score > highScore) {
      setHighScore(score);
      try {
        window.localStorage.setItem(HIGH_SCORE_KEY, String(score));
      } catch {
        // Ignore storage issues
      }
    }
  }, [over, score, highScore]);

  const steer = (direction: -1 | 1) => {
    moveRef.current = direction;
  };
  const stopSteer = () => {
    moveRef.current = 0;
  };

  const handleCanvasPointer = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - rect.left;
    steer(x < rect.width / 2 ? -1 : 1);
    window.setTimeout(stopSteer, 220);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="overflow-hidden rounded-3xl border border-white/10 bg-[#191D3A] shadow-elevated"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#7857FF] text-white">
            <Gauge className="h-4 w-4" />
          </div>
          <div>
            <h3 className="font-display text-sm font-bold text-white">Skip-the-Line Dash</h3>
            <p className="text-[11px] text-white/50">
              Waiting-lounge arcade · dodge WAIT barriers, collect fast-pass gems
              {tokenNumber ? ` · watching ${tokenNumber}` : ''}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={togglePause}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/5 px-2.5 py-1.5 text-[11px] font-semibold text-white/80 transition hover:border-[#38D9E6]/45"
          >
            {paused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
            {paused ? 'Resume' : 'Pause'}
          </button>
          <button
            type="button"
            onClick={restart}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/5 px-2.5 py-1.5 text-[11px] font-semibold text-white/80 transition hover:border-[#7857FF]/55"
          >
            <RotateCcw className="h-3 w-3" />
            Restart
          </button>
          <button
            type="button"
            onClick={() => updatePrefs({ soundAlerts: !prefs.soundAlerts })}
            aria-pressed={prefs.soundAlerts}
            aria-label="Toggle arcade sound"
            className="rounded-lg border border-white/12 bg-white/5 p-1.5 text-white/70 transition hover:text-white"
          >
            {prefs.soundAlerts ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {readyBanner && (
        <div className="border-b border-[#38D9E6]/30 bg-[#38D9E6]/12 px-5 py-2.5 text-[11px] font-semibold text-[#38D9E6]">
          Your pass is ready — the arcade paused and chimed so you can head to the counter.
        </div>
      )}

      <div className="grid gap-0 lg:grid-cols-[1fr_168px]">
        <div className="relative">
          <canvas
            ref={canvasRef}
            onPointerDown={handleCanvasPointer}
            role="img"
            aria-label="Skip the Line Dash arcade game. Steer left and right to avoid WAIT barriers and collect gems."
            className="block h-auto w-full touch-none select-none"
          />
          <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between px-3 py-2 font-mono text-[10px] font-bold text-white/70">
            <span>SCORE <span className="text-[#38D9E6]">{score}</span></span>
            <span className="flex items-center gap-1">
              {Array.from({ length: 3 }).map((_, i) => (
                <span
                  key={i}
                  className={`h-2 w-2 rounded-full ${i < lives ? 'bg-[#FF647C]' : 'bg-white/15'}`}
                />
              ))}
            </span>
            <span>HI {Math.max(highScore, score)}</span>
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-white/10 bg-[#101426] px-3 py-2">
            <button
              type="button"
              aria-label="Steer left"
              onPointerDown={() => steer(-1)}
              onPointerUp={stopSteer}
              onPointerLeave={stopSteer}
              className="flex-1 rounded-lg border border-white/12 bg-white/5 py-2 font-mono text-xs font-bold text-white/80 transition active:bg-[#7857FF] sm:hidden"
            >
              ◀
            </button>
            <span className="font-mono text-[10px] text-white/40">
              ← → / A D / tap sides · Space pause
            </span>
            <button
              type="button"
              aria-label="Steer right"
              onPointerDown={() => steer(1)}
              onPointerUp={stopSteer}
              onPointerLeave={stopSteer}
              className="flex-1 rounded-lg border border-white/12 bg-white/5 py-2 font-mono text-xs font-bold text-white/80 transition active:bg-[#7857FF] sm:hidden"
            >
              ▶
            </button>
          </div>
        </div>

        <div className="border-t border-white/10 p-4 lg:border-l lg:border-t-0">
          <div className="text-[10px] font-bold uppercase tracking-widest text-[#38D9E6]">
            Run stats
          </div>
          <div className="mt-3 space-y-2.5">
            <div className="flex items-center justify-between rounded-xl bg-white/5 px-3 py-2">
              <span className="text-[11px] text-white/55">Fast-pass gems</span>
              <span className="font-mono text-sm font-bold text-[#38D9E6]">{gems}</span>
            </div>
            <div className="flex items-center justify-between rounded-xl bg-white/5 px-3 py-2">
              <span className="text-[11px] text-white/55">Priority stars</span>
              <span className="font-mono text-sm font-bold text-[#FFB84D]">{stars}</span>
            </div>
            <div className="flex items-center justify-between rounded-xl bg-white/5 px-3 py-2">
              <span className="text-[11px] text-white/55">High score</span>
              <span className="font-mono text-sm font-bold text-white">{Math.max(highScore, score)}</span>
            </div>
          </div>
          <p className="mt-3 text-[10px] leading-relaxed text-white/40">
            The game auto-pauses and chimes the moment your live pass reaches
            &ldquo;Serving Now&rdquo;.
          </p>
        </div>
      </div>
    </motion.div>
  );
}
