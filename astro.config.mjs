// @ts-check
import { defineConfig, fontProviders } from 'astro/config';
import react from '@astrojs/react';

export default defineConfig({
  output: 'static',
  integrations: [react()],
  devToolbar: { enabled: false },
  // The same two reading and heading faces as shiru-site; the reasons are in DESIGN.md.
  fonts: [
    {
      provider: fontProviders.google(),
      name: 'Atkinson Hyperlegible Next',
      cssVariable: '--font-body',
      weights: [400, 700],
      styles: ['normal', 'italic'],
      subsets: ['latin', 'latin-ext'],
      fallbacks: ['Arial', 'sans-serif'],
    },
    {
      // "Alice in Wonderland" by Marco T.L. NON-COMMERCIAL use only. Served unmodified, under its own name,
      // with its read-me beside it (also published at /fonts/Shhhst!.txt).
      provider: fontProviders.local(),
      name: 'Alice in Wonderland',
      cssVariable: '--font-display',
      fallbacks: ['Georgia', 'serif'],
      options: {
        variants: [{ src: ['./src/assets/fonts/alice-in-wonderland/Alice_in_Wonderland_3.ttf'], weight: 400, style: 'normal' }],
      },
    },
  ],
});
