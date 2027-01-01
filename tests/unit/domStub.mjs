// Minimal canvas stub so the Three.js model can be built inside Node (no browser).
const makeCtx = () =>
  new Proxy(
    {
      createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      getImageData: (_x, _y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      createRadialGradient: () => ({ addColorStop() {} }),
    },
    { get: (t, k) => (k in t ? t[k] : () => {}), set: () => true }
  );
globalThis.document ??= {
  createElement: () => ({ width: 0, height: 0, getContext: makeCtx }),
};
