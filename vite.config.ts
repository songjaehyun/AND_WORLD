import { defineConfig } from 'vite';

// GitHub project Pages URL / OCI path: …/AND_WORLD/
// Dev (`vite`) stays at `/`. Production build + `vite preview` use the repo path base.
export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? '/AND_WORLD/' : '/',
  plugins: [
    {
      name: 'adsense-dev-adbreak-test',
      transformIndexHtml(html) {
        // Ad Placement API test creatives on localhost only — never in production builds.
        if (command !== 'serve') return html;
        return html.replace(
          /(<script\s+async\s+crossorigin="anonymous"\s+src="https:\/\/pagead2\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js\?client=[^"]+")/,
          '$1\n      data-adbreak-test="on"',
        );
      },
    },
  ],
}));
