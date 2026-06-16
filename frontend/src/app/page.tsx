'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { Navbar } from '@/components/Navbar';

// Данные для ленты «живых» сделок и категорий.
const DEALS: [string, string, string][] = [
  ['ЛЕНДИНГ NEXT.JS', '$450', 'ЭСКРОУ'],
  ['ЛОГОТИП + АЙДЕНТИКА', '$220', 'ЭСКРОУ'],
  ['SEO-АУДИТ', '$180', 'ВЫПЛАЧЕНО'],
  ['МОНТАЖ ВИДЕО 4K', '$140', 'В РАБОТЕ'],
  ['МОБ. ПРИЛОЖЕНИЕ', '$1 200', 'ЭСКРОУ'],
  ['TELEGRAM-БОТ', '$390', 'ЭСКРОУ'],
  ['ТЕКСТЫ ДЛЯ БЛОГА ×5', '$150', 'ВЫПЛАЧЕНО'],
  ['ДАШБОРД UI-KIT', '$540', 'В РАБОТЕ'],
];

const CATS: { ico: string; name: string; meta: string; cls: string }[] = [
  { ico: '⌘', name: 'Разработка', meta: '3 280 услуг · от $90', cls: 'big' },
  { ico: '◈', name: 'Дизайн', meta: '2 140 услуг', cls: 'wide' },
  { ico: '✦', name: 'Маркетинг', meta: '1 510', cls: '' },
  { ico: '¶', name: 'Тексты', meta: '980', cls: '' },
  { ico: '►', name: 'Видео и аудио', meta: '760', cls: '' },
  { ico: '◆', name: 'Бизнес', meta: '640', cls: '' },
];

export default function HomePage() {
  const root = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // --- Сигнатурный элемент: интерактивная «сеть специалистов» на canvas ---
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fine = matchMedia('(pointer: fine)').matches;
    const DPR = Math.min(window.devicePixelRatio || 1, 2);

    type Node = { x: number; y: number; vx: number; vy: number; r: number };
    let W = 0;
    let H = 0;
    let nodes: Node[] = [];
    let raf = 0;
    let pmx = -9999;
    let pmy = -9999;

    const build = () => {
      const count = window.innerWidth < 760 ? 26 : 64;
      nodes = Array.from({ length: count }, () => ({
        x: Math.random() * W,
        y: Math.random() * H,
        vx: (Math.random() - 0.5) * 0.25 * DPR,
        vy: (Math.random() - 0.5) * 0.25 * DPR,
        r: (Math.random() * 1.6 + 1) * DPR,
      }));
    };
    const resize = () => {
      W = canvas.width = window.innerWidth * DPR;
      H = canvas.height = window.innerHeight * DPR;
      canvas.style.width = window.innerWidth + 'px';
      canvas.style.height = window.innerHeight + 'px';
      build();
    };

    const LINK = 150 * DPR;
    const PULL = 190 * DPR;
    const onMove = (e: MouseEvent) => {
      pmx = e.clientX * DPR;
      pmy = e.clientY * DPR;
    };
    const onOut = () => {
      pmx = -9999;
      pmy = -9999;
    };

    const frame = () => {
      ctx.clearRect(0, 0, W, H);
      for (const n of nodes) {
        if (!reduce) {
          n.x += n.vx;
          n.y += n.vy;
          if (n.x < 0 || n.x > W) n.vx *= -1;
          if (n.y < 0 || n.y > H) n.vy *= -1;
        }
        if (pmx > -9000) {
          const dx = pmx - n.x;
          const dy = pmy - n.y;
          const d = Math.hypot(dx, dy);
          if (d < PULL) {
            n.x += (dx / d) * 0.4;
            n.y += (dy / d) * 0.4;
          }
        }
      }
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i];
          const b = nodes[j];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < LINK) {
            ctx.strokeStyle = `rgba(168,85,247,${(1 - d / LINK) * 0.35})`;
            ctx.lineWidth = DPR;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }
      if (pmx > -9000) {
        for (const n of nodes) {
          const d = Math.hypot(pmx - n.x, pmy - n.y);
          if (d < PULL) {
            ctx.strokeStyle = `rgba(245,158,11,${(1 - d / PULL) * 0.8})`;
            ctx.lineWidth = 1.2 * DPR;
            ctx.beginPath();
            ctx.moveTo(pmx, pmy);
            ctx.lineTo(n.x, n.y);
            ctx.stroke();
          }
        }
        ctx.fillStyle = 'rgba(245,158,11,.9)';
        ctx.beginPath();
        ctx.arc(pmx, pmy, 4 * DPR, 0, 7);
        ctx.fill();
      }
      for (const n of nodes) {
        ctx.fillStyle = 'rgba(217,200,255,.85)';
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r, 0, 7);
        ctx.fill();
      }
      raf = requestAnimationFrame(frame);
    };

    resize();
    window.addEventListener('resize', resize);
    if (fine) {
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseout', onOut);
    }
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseout', onOut);
    };
  }, []);

  // --- Reveal при скролле, счётчики, магнитные кнопки, 3D-наклон, эскроу-цикл ---
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fine = matchMedia('(pointer: fine)').matches;
    const cleanups: Array<() => void> = [];

    const animateCount = (node: HTMLElement) => {
      const to = parseFloat(node.dataset.to || '0');
      const fmt = node.dataset.fmt;
      const t0 = performance.now();
      const dur = 1400;
      const step = (t: number) => {
        let p = Math.min((t - t0) / dur, 1);
        p = 1 - Math.pow(1 - p, 3);
        const v = to * p;
        node.textContent =
          fmt === 'space'
            ? Math.round(v).toLocaleString('ru-RU')
            : fmt === 'dec'
              ? v.toFixed(1)
              : fmt === 'money'
                ? '$' + v.toFixed(1) + 'M'
                : String(Math.round(v));
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (!en.isIntersecting) return;
          en.target.classList.add('in');
          en.target
            .querySelectorAll<HTMLElement>('.lp-num[data-to]')
            .forEach(animateCount);
          io.unobserve(en.target);
        });
      },
      { threshold: 0.25 },
    );
    el.querySelectorAll('.lp-reveal').forEach((n) => io.observe(n));
    cleanups.push(() => io.disconnect());

    if (fine && !reduce) {
      el.querySelectorAll<HTMLElement>('.lp-mag').forEach((b) => {
        const move = (e: MouseEvent) => {
          const r = b.getBoundingClientRect();
          const x = e.clientX - r.left - r.width / 2;
          const y = e.clientY - r.top - r.height / 2;
          b.style.transform = `translate(${x * 0.3}px,${y * 0.4}px)`;
        };
        const leave = () => {
          b.style.transform = '';
        };
        b.addEventListener('mousemove', move);
        b.addEventListener('mouseleave', leave);
        cleanups.push(() => {
          b.removeEventListener('mousemove', move);
          b.removeEventListener('mouseleave', leave);
        });
      });

      el.querySelectorAll<HTMLElement>('.lp-tile').forEach((c) => {
        const glow = c.querySelector<HTMLElement>('.lp-glow');
        const move = (e: MouseEvent) => {
          const r = c.getBoundingClientRect();
          const px = (e.clientX - r.left) / r.width;
          const py = (e.clientY - r.top) / r.height;
          c.style.transform = `perspective(800px) rotateY(${(px - 0.5) * 12}deg) rotateX(${(0.5 - py) * 12}deg) translateZ(6px)`;
          if (glow) {
            glow.style.left = e.clientX - r.left + 'px';
            glow.style.top = e.clientY - r.top + 'px';
          }
        };
        const leave = () => {
          c.style.transform = '';
        };
        c.addEventListener('mousemove', move);
        c.addEventListener('mouseleave', leave);
        cleanups.push(() => {
          c.removeEventListener('mousemove', move);
          c.removeEventListener('mouseleave', leave);
        });
      });
    }

    const steps = Array.from(el.querySelectorAll<HTMLElement>('.lp-fstep'));
    const dot = el.querySelector<SVGCircleElement>('#lpDot');
    const path = el.querySelector<SVGPathElement>('#lpPath');
    if (path && dot && steps.length) {
      const len = path.getTotalLength();
      let active = 0;
      const tick = () => {
        steps.forEach((s, i) => s.classList.toggle('on', i === active));
        const seg = active / steps.length + 0.16;
        const pt = path.getPointAtLength(len * seg);
        dot.setAttribute('cx', String(pt.x));
        dot.setAttribute('cy', String(pt.y));
        active = (active + 1) % steps.length;
      };
      tick();
      if (!reduce) {
        const id = window.setInterval(tick, 1600);
        cleanups.push(() => clearInterval(id));
      }
    }

    return () => cleanups.forEach((fn) => fn());
  }, []);

  return (
    <div className="lp" ref={root}>
      <style>{CSS}</style>
      <div className="lp-bg" aria-hidden="true" />
      <canvas className="lp-net" ref={canvasRef} aria-hidden="true" />

      <Navbar />

      {/* HERO */}
      <header className="lp-hero">
        <div className="lp-wrap">
          <span className="lp-eyebrow">
            <span className="lp-live" />
            МАРКЕТПЛЕЙС УСЛУГ · ЭСКРОУ ВСТРОЕН
          </span>
          <h1 className="lp-h1">
            <span className="lp-ln">
              <span className="lp-w" style={{ animationDelay: '.15s' }}>
                Замысел
              </span>{' '}
              <span className="lp-w" style={{ animationDelay: '.27s' }}>
                встречает
              </span>
            </span>
            <span className="lp-ln">
              <span className="lp-w lp-grad" style={{ animationDelay: '.39s' }}>
                мастерство.
              </span>
            </span>
          </h1>
          <p className="lp-lede">
            Маркетплейс услуг, где сделку защищает эскроу: специалист получает оплату только после
            того, как вы приняли работу. Найдите своего за минуты.
          </p>
          <div className="lp-cta">
            <Link href="/catalog" className="lp-btn lp-btn-primary lp-mag">
              Найти специалиста →
            </Link>
            <Link href="/register" className="lp-btn lp-btn-ghost lp-mag">
              Продавать услуги
            </Link>
          </div>
        </div>

        <div className="lp-ticker" aria-hidden="true">
          <div className="lp-track">
            {[...DEALS, ...DEALS].map((d, i) => (
              <span className="lp-tk" key={i}>
                <b>{d[0]}</b> · {d[1]} · <span className="lp-ok">✓ {d[2]}</span>
              </span>
            ))}
          </div>
        </div>
      </header>

      {/* STATS */}
      <section className="lp-sec" id="stats">
        <div className="lp-wrap">
          <div className="lp-reveal" style={{ marginBottom: 46 }}>
            <div className="lp-label">Живая сеть</div>
            <h2 className="lp-title">Тысячи специалистов уже работают здесь</h2>
          </div>
          <div className="lp-stats">
            {[
              { to: '12400', fmt: 'space', cap: 'специалистов в сети' },
              { to: '87000', fmt: 'space', cap: 'завершённых сделок' },
              { to: '4.9', fmt: 'dec', cap: 'средний рейтинг' },
              { to: '2.4', fmt: 'money', cap: 'под защитой эскроу' },
            ].map((s) => (
              <div className="lp-stat lp-reveal" key={s.cap}>
                <div className="lp-num" data-to={s.to} data-fmt={s.fmt}>
                  0
                </div>
                <div className="lp-cap">{s.cap}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CATEGORIES */}
      <section className="lp-sec" id="cats">
        <div className="lp-wrap">
          <div className="lp-reveal">
            <div className="lp-label">Категории</div>
            <h2 className="lp-title">Любая задача — есть кому решить</h2>
          </div>
          <div className="lp-bento">
            {CATS.map((c) => (
              <Link href="/catalog" key={c.name} className={`lp-tile lp-reveal ${c.cls}`}>
                <span className="lp-glow" />
                <div className="lp-ico">{c.ico}</div>
                <div className="lp-foot">
                  <div>
                    <h3>{c.name}</h3>
                    <div className="lp-cnt">{c.meta}</div>
                  </div>
                  <div className="lp-arrow">→</div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ESCROW FLOW */}
      <section className="lp-sec" id="flow">
        <div className="lp-wrap">
          <div className="lp-reveal" style={{ marginBottom: 50 }}>
            <div className="lp-label">Безопасная сделка</div>
            <h2 className="lp-title">Деньги под защитой на каждом шаге</h2>
          </div>
          <div className="lp-flow">
            <div className="lp-stage lp-reveal">
              <svg
                viewBox="0 0 400 300"
                width="100%"
                height="100%"
                preserveAspectRatio="xMidYMid meet"
              >
                <defs>
                  <linearGradient id="lpG" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#8b5cf6" />
                    <stop offset="1" stopColor="#d946ef" />
                  </linearGradient>
                </defs>
                <path
                  id="lpPath"
                  d="M70,80 C160,40 240,40 330,80 C240,140 160,140 70,180 C160,220 240,220 330,260"
                  fill="none"
                  stroke="url(#lpG)"
                  strokeWidth="2.5"
                  strokeDasharray="5 7"
                  opacity="0.5"
                />
                <circle r="9" fill="#f59e0b" id="lpDot">
                  <animate
                    attributeName="opacity"
                    values="1;.6;1"
                    dur="1.4s"
                    repeatCount="indefinite"
                  />
                </circle>
                <g fontFamily="ui-monospace, monospace" fontSize="11" fill="#b8aed6">
                  <circle cx="70" cy="80" r="6" fill="#8b5cf6" />
                  <text x="84" y="84">
                    Клиент
                  </text>
                  <circle cx="330" cy="80" r="6" fill="#8b5cf6" />
                  <text x="252" y="84">
                    Эскроу
                  </text>
                  <circle cx="70" cy="180" r="6" fill="#8b5cf6" />
                  <text x="84" y="184">
                    Проверка
                  </text>
                  <circle cx="330" cy="260" r="6" fill="#f59e0b" />
                  <text x="232" y="264">
                    Исполнитель
                  </text>
                </g>
              </svg>
            </div>
            <div className="lp-steps">
              {[
                {
                  n: 1,
                  h: 'Оплата',
                  p: 'Клиент оплачивает заказ. Цена и комиссия фиксируются снимком — позже их не изменить.',
                },
                {
                  n: 2,
                  h: 'Эскроу',
                  p: 'Сумма замораживается на балансе платформы. Исполнитель видит, что оплата защищена, и берётся за работу.',
                },
                {
                  n: 3,
                  h: 'Выплата',
                  p: 'Вы принимаете работу — и только тогда деньги переходят исполнителю. Двойная запись фиксирует каждое движение.',
                },
              ].map((s) => (
                <div className="lp-fstep lp-reveal" key={s.n}>
                  <div className="lp-fnum">{s.n}</div>
                  <div>
                    <h3>{s.h}</h3>
                    <p>{s.p}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="lp-sec" style={{ paddingTop: 40 }}>
        <div className="lp-wrap">
          <div className="lp-final lp-reveal">
            <div className="lp-final-in">
              <div className="lp-label" style={{ color: '#f59e0b' }}>
                Присоединяйтесь
              </div>
              <h2 style={{ marginTop: 14 }}>
                Найдите своего
                <br />
                специалиста сегодня
              </h2>
              <p style={{ maxWidth: 480, margin: '20px auto 34px' }}>
                Регистрация бесплатна и занимает минуту. Карта не нужна, пока не оформите первый
                заказ.
              </p>
              <Link href="/register" className="lp-btn lp-btn-primary lp-mag">
                Создать аккаунт →
              </Link>
            </div>
          </div>
        </div>
      </section>

      <footer className="lp-footer">
        <div className="lp-wrap lp-foot-in">
          <span>© 2026 SERVIO</span>
          <span>NEXT.JS · NESTJS · POSTGRESQL · STRIPE</span>
        </div>
      </footer>
    </div>
  );
}

// Самодостаточные стили лендинга (префикс lp-, чтобы не конфликтовать с globals.css).
const CSS = `
.lp{--brand:#8b5cf6;--bright:#a855f7;--fuchsia:#d946ef;--amber:#f59e0b;--mist:#efeafe;--mist2:#b8aed6;--dim:#7d7298;--line:rgba(168,85,247,.16);--glass:rgba(28,16,52,.55);
  position:relative;color:var(--mist2);font-family:var(--font-inter),system-ui,sans-serif;min-height:100vh}
.lp ::selection{background:var(--brand);color:#fff}
.lp h1,.lp h2,.lp h3{font-family:var(--font-display),system-ui,sans-serif;color:var(--mist);letter-spacing:-.03em;line-height:1.04;font-weight:800;margin:0}
.lp a{text-decoration:none;color:inherit}
.lp-cnt,.lp-tk,.lp-label,.lp-eyebrow{font-family:ui-monospace,'SF Mono',Menlo,monospace}

.lp-bg{position:fixed;inset:0;z-index:0;pointer-events:none;background:#0a0612;
  background-image:radial-gradient(40% 50% at 20% 16%,rgba(139,92,246,.30),transparent 70%),radial-gradient(45% 55% at 82% 28%,rgba(217,70,239,.18),transparent 70%),radial-gradient(55% 60% at 50% 96%,rgba(91,33,182,.30),transparent 72%),#0a0612}
.lp-net{position:fixed;inset:0;z-index:1;pointer-events:none}
.lp>*:not(.lp-bg):not(.lp-net){position:relative;z-index:2}

.lp-wrap{max-width:1200px;margin:0 auto;padding:0 28px}
.lp-btn{font:inherit;font-weight:600;font-size:14px;border:0;border-radius:13px;padding:13px 22px;cursor:pointer;display:inline-flex;align-items:center;gap:9px;transition:.2s;will-change:transform}
.lp-btn-primary{color:#fff;background:linear-gradient(120deg,var(--brand),var(--fuchsia));box-shadow:0 8px 30px rgba(168,85,247,.4)}
.lp-btn-primary:hover{box-shadow:0 12px 42px rgba(168,85,247,.6)}
.lp-btn-ghost{color:var(--mist);background:rgba(168,85,247,.06);border:1px solid var(--line)}
.lp-btn-ghost:hover{background:rgba(168,85,247,.14);border-color:var(--brand)}
.lp a:focus-visible,.lp button:focus-visible{outline:2px solid var(--bright);outline-offset:3px}

.lp-hero{padding:150px 0 70px;text-align:center}
.lp-eyebrow{display:inline-flex;align-items:center;gap:9px;font-size:12px;letter-spacing:.22em;color:var(--mist2);border:1px solid var(--line);background:var(--glass);backdrop-filter:blur(8px);padding:8px 16px;border-radius:999px}
.lp-live{width:7px;height:7px;border-radius:50%;background:var(--amber);animation:lpPulse 2s infinite}
@keyframes lpPulse{0%{box-shadow:0 0 0 0 rgba(245,158,11,.55)}70%{box-shadow:0 0 0 9px rgba(245,158,11,0)}100%{box-shadow:0 0 0 0 rgba(245,158,11,0)}}
.lp-h1{font-size:clamp(40px,8vw,98px);margin:26px 0 0;font-weight:800}
.lp-ln{display:block;overflow:hidden}
.lp-w{display:inline-block;transform:translateY(110%);opacity:0;animation:lpRise .9s cubic-bezier(.16,1,.3,1) forwards}
@keyframes lpRise{to{transform:translateY(0);opacity:1}}
.lp-grad{background:linear-gradient(105deg,var(--bright) 10%,var(--fuchsia) 55%,var(--amber) 110%);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent}
.lp-lede{max-width:620px;margin:28px auto 0;font-size:clamp(16px,2vw,20px);color:var(--mist2);opacity:0;animation:lpFade 1s .8s forwards}
@keyframes lpFade{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}
.lp-cta{margin-top:38px;display:flex;gap:14px;justify-content:center;flex-wrap:wrap;opacity:0;animation:lpFade 1s 1s forwards}
.lp-cta .lp-btn{padding:17px 30px;font-size:16px;border-radius:15px}

.lp-ticker{margin-top:64px;border-top:1px solid var(--line);border-bottom:1px solid var(--line);background:var(--glass);backdrop-filter:blur(8px);overflow:hidden;-webkit-mask-image:linear-gradient(90deg,transparent,#000 12%,#000 88%,transparent);mask-image:linear-gradient(90deg,transparent,#000 12%,#000 88%,transparent)}
.lp-track{display:flex;white-space:nowrap;width:max-content;animation:lpSlide 38s linear infinite}
.lp-ticker:hover .lp-track{animation-play-state:paused}
@keyframes lpSlide{to{transform:translateX(-50%)}}
.lp-tk{display:inline-flex;align-items:center;gap:12px;padding:15px 30px;font-size:13px;color:var(--mist2);border-right:1px solid var(--line)}
.lp-tk b{color:var(--mist)}.lp-ok{color:var(--amber)}

.lp-sec{padding:120px 0}
.lp-reveal{opacity:0;transform:translateY(34px);transition:.9s cubic-bezier(.2,.8,.2,1)}
.lp-reveal.in{opacity:1;transform:none}
.lp-label{font-size:12px;letter-spacing:.22em;color:var(--bright);text-transform:uppercase}
.lp-title{font-size:clamp(30px,4.6vw,56px);margin-top:14px;max-width:16ch}

.lp-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:24px}
.lp-stat{padding:34px 26px;border:1px solid var(--line);border-radius:22px;background:var(--glass);backdrop-filter:blur(10px);position:relative;overflow:hidden}
.lp-stat::after{content:"";position:absolute;inset:0;background:radial-gradient(60% 80% at 50% 0%,rgba(168,85,247,.12),transparent 70%)}
.lp-num{font-family:var(--font-display),sans-serif;font-weight:800;font-size:clamp(34px,4.4vw,52px);color:var(--mist);line-height:1;position:relative}
.lp-cap{margin-top:10px;font-size:14px;color:var(--mist2);position:relative}

.lp-bento{display:grid;grid-template-columns:repeat(6,1fr);grid-auto-rows:170px;gap:18px;margin-top:54px}
.lp-tile{grid-column:span 2;border:1px solid var(--line);border-radius:22px;background:linear-gradient(160deg,#140b24,rgba(20,11,36,.4));padding:24px;position:relative;overflow:hidden;transform-style:preserve-3d;transition:border-color .3s,box-shadow .3s;will-change:transform;display:block}
.lp-tile:hover{border-color:var(--brand);box-shadow:0 20px 60px rgba(124,58,237,.28)}
.lp-tile.big{grid-column:span 3;grid-row:span 2}
.lp-tile.wide{grid-column:span 3}
.lp-glow{position:absolute;width:280px;height:280px;border-radius:50%;background:radial-gradient(circle,rgba(168,85,247,.35),transparent 65%);opacity:0;transition:.3s;pointer-events:none;transform:translate(-50%,-50%)}
.lp-tile:hover .lp-glow{opacity:1}
.lp-tile h3{font-size:21px;transform:translateZ(40px)}
.lp-tile.big h3{font-size:34px}
.lp-cnt{font-size:12px;color:var(--dim);margin-top:8px;transform:translateZ(25px)}
.lp-ico{font-size:30px;transform:translateZ(55px)}
.lp-tile.big .lp-ico{font-size:46px}
.lp-foot{position:absolute;left:24px;bottom:22px;right:24px;display:flex;justify-content:space-between;align-items:flex-end;transform:translateZ(30px)}
.lp-arrow{width:34px;height:34px;border-radius:10px;border:1px solid var(--line);display:grid;place-items:center;color:var(--mist);transition:.25s}
.lp-tile:hover .lp-arrow{background:var(--brand);border-color:var(--brand);transform:translate(3px,-3px)}

.lp-flow{display:grid;grid-template-columns:1fr 1fr;gap:60px;align-items:center}
.lp-stage{position:relative;height:300px;border:1px solid var(--line);border-radius:22px;background:var(--glass);backdrop-filter:blur(10px);overflow:hidden}
.lp-steps{display:flex;flex-direction:column;gap:18px}
.lp-fstep{display:flex;gap:18px;align-items:flex-start;padding:20px;border:1px solid var(--line);border-radius:16px;background:rgba(20,11,36,.4);transition:.3s}
.lp-fstep.on{border-color:var(--brand);background:rgba(124,58,237,.1);box-shadow:0 8px 30px rgba(124,58,237,.2)}
.lp-fnum{flex:0 0 auto;width:42px;height:42px;border-radius:12px;display:grid;place-items:center;font-family:var(--font-display),sans-serif;font-weight:800;color:var(--mist);background:rgba(168,85,247,.12);border:1px solid var(--line);transition:.3s}
.lp-fstep.on .lp-fnum{background:linear-gradient(120deg,var(--brand),var(--fuchsia));color:#fff}
.lp-fstep h3{font-size:18px;margin-bottom:4px}.lp-fstep p{font-size:14px;margin:0}

.lp-final{text-align:center;border:1px solid var(--line);border-radius:32px;padding:80px 40px;position:relative;overflow:hidden;background:linear-gradient(135deg,rgba(124,58,237,.16),rgba(217,70,239,.1))}
.lp-final::before{content:"";position:absolute;inset:-50%;background:conic-gradient(from 0deg,transparent,rgba(168,85,247,.25),transparent 30%);animation:lpSpin 12s linear infinite}
@keyframes lpSpin{to{transform:rotate(360deg)}}
.lp-final-in{position:relative}
.lp-final h2{font-size:clamp(34px,5.5vw,64px)}

.lp-footer{border-top:1px solid var(--line);padding:40px 0;color:var(--dim);font-size:13px}
.lp-foot-in{display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px;font-family:ui-monospace,monospace}

@media(max-width:920px){
  .lp-stats{grid-template-columns:repeat(2,1fr)}
  .lp-bento{grid-template-columns:repeat(2,1fr);grid-auto-rows:150px}
  .lp-tile,.lp-tile.big,.lp-tile.wide{grid-column:span 2;grid-row:span 1}
  .lp-tile.big{grid-row:span 2}
  .lp-flow{grid-template-columns:1fr;gap:30px}
  .lp-hero{padding:120px 0 50px}
  .lp-sec{padding:80px 0}
}
@media(prefers-reduced-motion:reduce){
  .lp-w{transform:none;opacity:1;animation:none}
  .lp-lede,.lp-cta{opacity:1;animation:none}
  .lp-reveal{opacity:1;transform:none}
  .lp-final::before{animation:none}
}
`;
