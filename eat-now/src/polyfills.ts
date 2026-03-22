(window as any).global = window;
(window as any).process = { env: { DEBUG: undefined }, browser: true };
(window as any).Buffer = (window as any).Buffer || [];
(globalThis as any).global = globalThis;
