import { defineConfig } from 'vite';

// Relative base: the same build works at the domain root and under /RobotAIMini/ on GitHub Pages.
export default defineConfig({ base: './', build: { chunkSizeWarningLimit: 900 } });
