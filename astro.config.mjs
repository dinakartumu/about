import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

import react from '@astrojs/react';

/** The design system's reference page, served at /styleguide in dev only. */
const styleguide = {
  name: 'styleguide',
  hooks: {
    'astro:config:setup': ({ command, injectRoute }) => {
      if (command === 'dev') {
        injectRoute({ pattern: '/styleguide', entrypoint: './src/styleguide/index.astro' });
      }
    },
  },
};

export default defineConfig({
  site: 'https://dinakartumu.com',
  integrations: [sitemap(), react(), styleguide],
  // Astro's dev toolbar sits where the phone tab bar does.
  devToolbar: { enabled: false },
});
