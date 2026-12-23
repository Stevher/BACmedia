"use client";
import { useEffect, useRef } from "react";

// Stars drift upward. Repulsion displacement is tracked separately from natural
// position so the spring always pulls back toward exactly zero offset.

const REPEL_RADIUS = 200;
const REPEL_FORCE = 1.2;  // gentle push — Elory feel
const SPRING = 0.025;     // slow spring, stars glide back over ~2s
const DAMP = 0.97;        // high damping — liquid float, no snapping
const YELLOW_CHANCE = 0.08;

interface Star {
  // natural orbit position (moves upward, wraps)
  bx: number; by: number;
  // repulsion displacement (independent of orbit)
  dx: number; dy: number;
  // repulsion velocity (applied to displacement, decays via DAMP)
  dvx: number; dvy: number;
  r: number;
  baseAlpha: number;
  alpha: number;
  phase: number;
  speed: number;
  yellow: boolean;
}

function mkStars(w: number, h: number): Star[] {
  return Array.from({ length: 400 }, () => {
    const baseAlpha = 0.1 + Math.random() * 0.5;
    return {
      bx: Math.random() * w,
      by: Math.random() * h,
      dx: 0, dy: 0,
      dvx: 0, dvy: 0,
      r: 0.4 + Math.random() * 1.4,
      baseAlpha,
      alpha: baseAlpha,
      phase: Math.random() * Math.PI * 2,
      speed: 0.05 + Math.random() * 0.15,
      yellow: Math.random() < YELLOW_CHANCE,
    };
  });
}

export default function StarField() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let stars: Star[] = [];
    let W = 0, H = 0;
    let mouseX = -9999, mouseY = -9999;

    function resize() {
      W = canvas!.clientWidth;
      H = canvas!.clientHeight;
      canvas!.width = W;
      canvas!.height = H;
      stars = mkStars(W, H);
    }

    function draw() {
      if (!canvas || !ctx) return;
      ctx.clearRect(0, 0, W, H);

      const rect = canvas.getBoundingClientRect();
      // Mouse in canvas-local coords
      const mx = mouseX - rect.left;
      const my = mouseY - rect.top;

      for (const s of stars) {
        // Natural upward drift
        s.phase += s.speed * 0.016;
        s.alpha = s.baseAlpha * (0.6 + 0.4 * Math.sin(s.phase));
        s.by -= s.speed * 0.3;
        if (s.by < -2) {
          s.by = H + 2;
          s.bx = Math.random() * W;
          s.dx = 0; s.dy = 0;
          s.dvx = 0; s.dvy = 0;
        }

        // Render position = natural + displacement
        const rx = s.bx + s.dx;
        const ry = s.by + s.dy;

        // Repulsion: push displacement away from cursor
        const ex = rx - mx;
        const ey = ry - my;
        const dist = Math.hypot(ex, ey);
        if (dist < REPEL_RADIUS && dist > 0) {
          const t = (1 - dist / REPEL_RADIUS) ** 1.5;
          s.dvx += (ex / dist) * t * REPEL_FORCE;
          s.dvy += (ey / dist) * t * REPEL_FORCE;
        }

        // Spring: pull displacement back toward 0 (the natural orbit)
        s.dvx += -s.dx * SPRING;
        s.dvy += -s.dy * SPRING;

        // Apply and damp displacement velocity
        s.dx += s.dvx;
        s.dy += s.dvy;
        s.dvx *= DAMP;
        s.dvy *= DAMP;

        // Alpha fade near cursor (uses displaced position)
        let proximityAlpha = s.alpha;
        if (dist < REPEL_RADIUS) {
          const fade = dist < 40 ? 0 : (dist - 40) / (REPEL_RADIUS - 40);
          proximityAlpha *= fade ** 1.5;
        }

        if (proximityAlpha < 0.002) continue;

        ctx.beginPath();
        ctx.arc(rx, ry, s.r, 0, Math.PI * 2);
        ctx.fillStyle = s.yellow
          ? `rgba(255,221,21,${proximityAlpha})`
          : `rgba(240,237,232,${proximityAlpha})`;
        ctx.fill();
      }

      raf = requestAnimationFrame(draw);
    }

    function onMouseMove(e: MouseEvent) { mouseX = e.clientX; mouseY = e.clientY; }
    function onTouchMove(e: TouchEvent) {
      if (e.touches.length > 0) { mouseX = e.touches[0].clientX; mouseY = e.touches[0].clientY; }
    }
    function resetMouse() { mouseX = -9999; mouseY = -9999; }

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseleave", resetMouse);
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("touchend", resetMouse);
    raf = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseleave", resetMouse);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", resetMouse);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="absolute inset-0 w-full h-full pointer-events-none"
      style={{ zIndex: 0, opacity: 0.85 }}
    />
  );
}
