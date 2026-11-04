"use client";

import React, { useEffect, useRef, useState } from "react";
import { Move3d } from "lucide-react";

/**
 * Interactive 3D model of the TV Terrarium (loaded from /tv_terrarium.3mf).
 * Press and hold, then drag to rotate. Gently auto-spins until first touched.
 */
export function Terrarium3DViewer() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let disposed = false;
    let frame = 0;
    let cleanup = () => {};

    (async () => {
      const THREE = await import("three");
      const { ThreeMFLoader } = await import(
        "three/examples/jsm/loaders/3MFLoader.js"
      );
      if (disposed) return;

      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      container.appendChild(renderer.domElement);
      renderer.domElement.style.display = "block";
      renderer.domElement.style.touchAction = "none";

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 5000);

      scene.add(new THREE.HemisphereLight(0xffffff, 0x203020, 1.4));
      const key = new THREE.DirectionalLight(0xffffff, 2.2);
      key.position.set(3, 5, 4);
      scene.add(key);
      const rim = new THREE.DirectionalLight(0x34d399, 1.2);
      rim.position.set(-4, 2, -3);
      scene.add(rim);

      const pivot = new THREE.Group();
      scene.add(pivot);

      const resize = () => {
        const w = container.clientWidth;
        const h = container.clientHeight;
        renderer.setSize(w, h);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      };
      resize();
      const ro = new ResizeObserver(resize);
      ro.observe(container);

      try {
        const model = await new ThreeMFLoader().loadAsync("/tv_terrarium.3mf");
        if (disposed) return;

        // 3MF is Z-up; three.js is Y-up.
        model.rotation.x = -Math.PI / 2;
        model.traverse((o) => {
          const mesh = o as import("three").Mesh;
          if (mesh.isMesh) {
            const mats = Array.isArray(mesh.material)
              ? mesh.material
              : [mesh.material];
            mats.forEach((m) => {
              (m as import("three").MeshStandardMaterial).side = THREE.DoubleSide;
            });
          }
        });

        // Center & fit.
        const holder = new THREE.Group();
        holder.add(model);
        const box = new THREE.Box3().setFromObject(holder);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        model.position.sub(center);
        const radius = Math.max(size.x, size.y, size.z) * 0.5;
        const dist = radius / Math.sin((camera.fov * Math.PI) / 360);
        camera.position.set(0, radius * 0.35, dist * 1.05);
        camera.lookAt(0, 0, 0);
        pivot.add(holder);
        setStatus("ready");
      } catch (e) {
        console.error("Failed to load 3MF model", e);
        setStatus("error");
      }

      // Press-and-drag rotation with inertia.
      let isDown = false;
      let lastX = 0;
      let lastY = 0;
      let velX = 0;
      let velY = 0;
      let autoSpin = true;
      const el = renderer.domElement;

      const onDown = (e: PointerEvent) => {
        isDown = true;
        autoSpin = false;
        lastX = e.clientX;
        lastY = e.clientY;
        el.setPointerCapture(e.pointerId);
        setDragging(true);
      };
      const onMove = (e: PointerEvent) => {
        if (!isDown) return;
        velX = (e.clientX - lastX) * 0.01;
        velY = (e.clientY - lastY) * 0.01;
        pivot.rotation.y += velX;
        pivot.rotation.x = Math.max(
          -Math.PI / 2.5,
          Math.min(Math.PI / 2.5, pivot.rotation.x + velY)
        );
        lastX = e.clientX;
        lastY = e.clientY;
      };
      const onUp = (e: PointerEvent) => {
        isDown = false;
        if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
        setDragging(false);
      };
      el.addEventListener("pointerdown", onDown);
      el.addEventListener("pointermove", onMove);
      el.addEventListener("pointerup", onUp);
      el.addEventListener("pointercancel", onUp);

      const tick = () => {
        frame = requestAnimationFrame(tick);
        if (!isDown) {
          if (autoSpin) {
            pivot.rotation.y += 0.004;
          } else {
            pivot.rotation.y += velX;
            velX *= 0.95;
            velY *= 0.95;
          }
        }
        renderer.render(scene, camera);
      };
      tick();

      cleanup = () => {
        ro.disconnect();
        el.removeEventListener("pointerdown", onDown);
        el.removeEventListener("pointermove", onMove);
        el.removeEventListener("pointerup", onUp);
        el.removeEventListener("pointercancel", onUp);
        renderer.dispose();
        scene.traverse((o) => {
          const m = o as import("three").Mesh;
          if (m.isMesh) {
            m.geometry.dispose();
            (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) =>
              x.dispose()
            );
          }
        });
        el.remove();
      };
    })();

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      cleanup();
    };
  }, []);

  return (
    <div className="relative max-w-3xl mx-auto mb-12">
      <div
        ref={containerRef}
        role="img"
        aria-label="Interactive 3D model of the TV Terrarium. Click and drag to rotate."
        className={`relative w-full aspect-[16/10] rounded-3xl border border-emerald-500/20 bg-gradient-to-b from-emerald-950/40 to-black/40 overflow-hidden select-none ${
          dragging ? "cursor-grabbing" : "cursor-grab"
        }`}
      />
      {status !== "ready" && (
        <div className="absolute inset-0 flex items-center justify-center text-emerald-400 font-mono text-sm pointer-events-none">
          {status === "loading" ? "Loading 3D model…" : "3D model unavailable"}
        </div>
      )}
      {status === "ready" && (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-2 px-3 py-1 rounded-full bg-black/60 border border-emerald-500/30 text-[11px] font-mono text-emerald-300 pointer-events-none">
          <Move3d className="w-3.5 h-3.5" />
          Hold &amp; drag to rotate
        </div>
      )}
    </div>
  );
}
