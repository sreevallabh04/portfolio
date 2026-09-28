import React, { useEffect, useRef } from 'react';
import { createThermal } from './thermal';

/**
 * The hero photo, with a synthetic thermal layer drawn over it in WebGL (see
 * thermal.js). The <img> is always the real photo; if WebGL is missing or the
 * context is lost, that is all anyone sees.
 */
export default function ThermalPhoto({ src, imgClassName, hostRef, blobs, full, onReady }) {
  const imgRef = useRef(null);
  const canvasRef = useRef(null);
  const hudRef = useRef(null);
  const readoutRef = useRef(null);
  const engine = useRef(null);
  const readyRef = useRef(onReady);

  useEffect(() => {
    readyRef.current = onReady;
  });

  useEffect(() => {
    if (!hostRef.current) return undefined;
    engine.current = createThermal({
      canvas: canvasRef.current,
      img: imgRef.current,
      host: hostRef.current,
      hud: hudRef.current,
      readout: readoutRef.current,
      blobs,
      onReady: (ok) => readyRef.current?.(ok),
    });
    return () => {
      engine.current?.destroy();
      engine.current = null;
      readyRef.current?.(false);
    };
  }, [src, hostRef, blobs]);

  useEffect(() => {
    engine.current?.setFull(!!full);
  }, [full]);

  return (
    <>
      <img ref={imgRef} src={src} alt="" className={imgClassName} />
      <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" />
      <div ref={hudRef} aria-hidden="true" className="thermal-hud">
        <span className="thermal-cross" />
        <span className="thermal-readout">
          <span>
            <b ref={readoutRef}>--.-</b>°C
          </span>
          <small>SYN-IR</small>
        </span>
      </div>
    </>
  );
}
