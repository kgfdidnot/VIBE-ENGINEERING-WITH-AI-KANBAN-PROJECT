"use client";

import { useCallback, useEffect, useRef } from "react";
import { prefersReducedMotion } from "@/lib/theme";

export function useSpotlight<T extends HTMLElement>() {
  const rafRef = useRef<number | null>(null);
  const pendingRef = useRef<{ target: T; x: number; y: number } | null>(null);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const onPointerMove = useCallback((event: React.PointerEvent<T>) => {
    if (event.pointerType === "touch" || prefersReducedMotion()) return;
    if (typeof window.matchMedia === "function" && !window.matchMedia("(pointer: fine)").matches) {
      return;
    }

    const target = event.currentTarget;
    const rect = target.getBoundingClientRect();
    pendingRef.current = {
      target,
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    };

    if (rafRef.current !== null) return;
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null;
      const pending = pendingRef.current;
      if (!pending) return;
      pending.target.style.setProperty("--spot-x", `${pending.x}px`);
      pending.target.style.setProperty("--spot-y", `${pending.y}px`);
    });
  }, []);

  const onPointerLeave = useCallback((event: React.PointerEvent<T>) => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    pendingRef.current = null;
    event.currentTarget.style.removeProperty("--spot-x");
    event.currentTarget.style.removeProperty("--spot-y");
  }, []);

  return { onPointerMove, onPointerLeave };
}
