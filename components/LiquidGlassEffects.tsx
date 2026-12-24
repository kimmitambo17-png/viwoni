"use client";

import { useEffect } from "react";

export default function LiquidGlassEffects() {
  useEffect(() => {
    let activeSurface: HTMLElement | null = null;
    let pointerX = 0;
    let pointerY = 0;
    let frame = 0;

    function clearSurface() {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      activeSurface?.style.removeProperty("--mx");
      activeSurface?.style.removeProperty("--my");
      activeSurface = null;
    }

    function onPointerMove(event: PointerEvent) {
      if (event.pointerType === "touch") return;
      const surface = event.target instanceof Element
        ? event.target.closest<HTMLElement>(".liquid-sheen, .card")
        : null;
      if (!surface) {
        clearSurface();
        return;
      }
      if (activeSurface !== surface) clearSurface();

      activeSurface = surface;
      pointerX = event.clientX;
      pointerY = event.clientY;
      if (frame) return;

      frame = requestAnimationFrame(() => {
        frame = 0;
        if (!activeSurface?.isConnected) return;
        const bounds = activeSurface.getBoundingClientRect();
        if (!bounds.width || !bounds.height) return;
        activeSurface.style.setProperty("--mx", `${((pointerX - bounds.left) / bounds.width) * 100}%`);
        activeSurface.style.setProperty("--my", `${((pointerY - bounds.top) / bounds.height) * 100}%`);
      });
    }

    function onPointerOut(event: PointerEvent) {
      if (!activeSurface || !(event.target instanceof Element)) return;
      const nextSurface = event.relatedTarget instanceof Element
        ? event.relatedTarget.closest<HTMLElement>(".liquid-sheen, .card")
        : null;
      if (event.target.closest(".liquid-sheen, .card") === activeSurface && nextSurface !== activeSurface) {
        clearSurface();
      }
    }

    document.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("pointerout", onPointerOut, { passive: true });
    return () => {
      document.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("pointerout", onPointerOut);
      clearSurface();
    };
  }, []);

  return null;
}
