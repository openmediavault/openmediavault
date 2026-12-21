import 'vitest-canvas-mock';

// The setup file is executed once per spec file in a shared worker.
if (!window.ResizeObserver) {
  window.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}
