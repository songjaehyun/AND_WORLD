import { defineConfig } from 'vite';

// GitHub project Pages URL: https://songjaehyun.github.io/AND_WORLD/
// Dev (`vite`) stays at `/`. Production build + `vite preview` use the repo path base.
export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? '/AND_WORLD/' : '/',
}));
