import { defineConfig } from 'vitepress';

export default defineConfig({
  title: 'Giraflow',
  titleTemplate: ':title · Giraflow',
  description: 'The whole spec of your software in one open file in your repo, with Event Modeling',
  srcDir: 'pages',
  outDir: '../giraflow/dist/client/docs',
  base: '/docs/',
  cleanUrls: true,
  sitemap: { hostname: 'https://giraflow.dev/docs/' },
  appearance: 'dark',
  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: '/docs/favicon.svg' }],
    ['link', { rel: 'preload', as: 'font', type: 'font/woff2', crossorigin: '', href: '/docs/inter.woff2' }],
  ],
  markdown: { theme: { dark: 'tokyo-night', light: 'github-light' } },
  themeConfig: {
    logo: '/favicon.svg',
    logoLink: { link: 'https://giraflow.dev', target: '_self' },
    search: { provider: 'local' },
    outline: { level: [2, 3], label: 'On this page' },
    nav: [
      { text: 'Docs', link: '/', activeMatch: '.' },
      { text: 'Open Giraflow', link: 'https://giraflow.dev/app', target: '_self' },
      { text: 'BoundlessDB', link: 'https://boundlessdb.dev', target: '_self' },
    ],
    sidebar: [
      {
        text: 'Begin',
        items: [
          { text: 'Getting started', link: '/getting-started' },
          { text: 'Working with your AI', link: '/with-your-ai' },
          { text: 'Event Modeling in ten minutes', link: '/event-modeling' },
        ],
      },
      {
        text: 'The model',
        items: [
          { text: 'The format', link: '/format' },
          { text: 'Scenarios', link: '/scenarios' },
          { text: 'Wireframes', link: '/wireframes' },
        ],
      },
      {
        text: 'Using it',
        items: [
          { text: 'Views', link: '/views' },
          { text: 'Checks and feedback', link: '/checks' },
          { text: 'Information Completeness Check', link: '/information-completeness' },
          { text: 'In the terminal', link: '/terminal' },
          { text: 'In your own page', link: '/embedding' },
          { text: 'Building it with your AI', link: '/building' },
          { text: 'From model to code', link: '/to-code' },
          { text: 'Stacks', link: '/stacks' },
        ],
      },
      {
        text: 'Good to know',
        items: [
          { text: 'Your data stays with you', link: '/privacy' },
          { text: 'Why a file', link: '/why' },
          { text: 'The instructions for your AI', link: '/giraflow-ai-instructions' },
        ],
      },
    ],
    socialLinks: [
      { icon: 'github', link: 'https://github.com/SBortz/giraflow' },
      { icon: 'npm', link: 'https://www.npmjs.com/package/giraflow' },
      { icon: 'youtube', link: 'https://www.youtube.com/@giraflowdev' },
    ],
    editLink: { pattern: ({ frontmatter }) => `https://github.com/SBortz/giraflow/edit/main/${frontmatter.source}`, text: 'Improve this page on GitHub' },
    footer: { message: 'Design it with <a href="https://giraflow.dev">Giraflow</a>, build it with <a href="https://boundlessdb.dev">BoundlessDB</a>. An open-source hobby project.', copyright: 'MIT license' },
  },
});
