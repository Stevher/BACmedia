"use client";
import { useEffect, useRef } from "react";

interface Star {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  baseAlpha: number;
  displayAlpha: number;
  speed: number;
  phase: number;
  yellow: boolean;
}

const REPEL_RADIUS = 200;
const REPEL_CORE = 60;
const REPEL_STRENGTH = 3.5;
const MAX_VEL = 10;

function mkStars(w: number, h: number, count: number): Star[] {
  return Array.from({ length: count }, () => {
    const baseAlpha = 0.1 + Math.random() * 0.5;
    return {
      x: Math.random() * w,
      y: Math.random() * h,
      vx: 0,
      vy: 0,
      r: 0.4 + Math.random() * 1.4,
      alpha: baseAlpha,
      baseAlpha,
      displayAlpha: baseAlpha,
      speed: 0.05 + Math.random() * 0.15,
      phase: Math.random() * Math.PI * 2,
      yellow: Math.random() < 0.08,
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
    let mouseX = -9999;
    let mouseY = -9999;

    function resize() {
      if (!canvas) return;
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      stars = mkStars(canvas.width, canvas.height, 400);
    }

    function onMouseMove(e: MouseEvent) {
      const rect = canvas!.getBoundingClientRect();
      mouseX = e.clientX - rect.left;
      mouseY = e.clientY - rect.top;
    }

    function onTouchMove(e: TouchEvent) {
      if (e.touches.length > 0) {
        const rect = canvas!.getBoundingClientRect();
        mouseX = e.touches[0].clientX - rect.left;
        mouseY = e.touches[0].clientY - rect.top;
      }
    }

    function resetMouse() {
      mouseX = -9999;
      mouseY = -9999;
    }

    function draw() {
      if (!canvas || !ctx) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      for (const s of stars) {
        // Twinkle
        s.phase += s.speed * 0.016;
        s.alpha = s.baseAlpha * (0.6 + 0.4 * Math.sin(s.phase));

        // Natural upward drift
        s.y -= s.speed * 0.3;
        if (s.y < -2) {
          s.y = canvas.height + 2;
          s.x = Math.random() * canvas.width;
          s.vx = 0;
          s.vy = 0;
        }

        // Repulsion from cursor
        const dx = s.x - mouseX;
        const dy = s.y - mouseY;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < REPEL_RADIUS && dist > 0) {
          const t = dist < REPEL_CORE
            ? 1
            : 1 - (dist - REPEL_CORE) / (REPEL_RADIUS - REPEL_CORE);
          const force = t * REPEL_STRENGTH;
          s.vx += (dx / dist) * force;
          s.vy += (dy / dist) * force;
          s.vx = Math.max(-MAX_VEL, Math.min(MAX_VEL, s.vx));
          s.vy = Math.max(-MAX_VEL, Math.min(MAX_VEL, s.vy));
        }

        // Apply and decay velocity
        s.x += s.vx;
        s.y += s.vy;
        s.vx *= 0.88;
        s.vy *= 0.88;

        // Fade: core disappears, outer ring dims
        let proximity: number;
        if (dist < REPEL_CORE) {
          proximity = 0;
        } else if (dist < REPEL_RADIUS) {
          proximity = ((dist - REPEL_CORE) / (REPEL_RADIUS - REPEL_CORE)) ** 1.5;
        } else {
          proximity = 1;
        }

        const lerpSpeed = proximity < (s.displayAlpha / (s.alpha || 0.001)) ? 0.25 : 0.06;
        s.displayAlpha += (s.alpha * proximity - s.displayAlpha) * lerpSpeed;

        if (s.displayAlpha < 0.002) continue;

        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fillStyle = s.yellow
          ? `rgba(255,221,21,${s.displayAlpha})`
          : `rgba(240,237,232,${s.displayAlpha})`;
        ctx.fill();
      }

      raf = requestAnimationFrame(draw);
    }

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
      style={{ opacity: 0.7, zIndex: 0 }}
    />
  );
}
