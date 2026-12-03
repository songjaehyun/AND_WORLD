import { defineConfig } from 'vite';

// GitHub project Pages URL: https://songjaehyun.github.io/AND_WORLD/
// Keep base `/` in `vite` (dev); use repo path only for production builds.
export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/AND_WORLD/' : '/',
}));
