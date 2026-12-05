import {themes as prismThemes} from 'prism-react-renderer';
import type {Config} from '@docusaurus/types';
import type * as Preset from '@docusaurus/preset-classic';

const appUrl = process.env.EXCEL_TRANSLATOR_APP_URL ?? '/excel-convert/';

const config: Config = {
  title: 'Excel Translator',
  tagline: 'User and technical documentation',
  favicon: 'img/excel-translator-mark.svg',
  url: 'http://localhost:3001',
  baseUrl: '/excel-convert-docs/',
  onBrokenLinks: 'throw',
  markdown: {mermaid: true},
  i18n: {
    defaultLocale: 'en',
    locales: ['en', 'ja'],
    localeConfigs: {
      en: {label: 'English'},
      ja: {label: '日本語'},
    },
  },
  presets: [
    [
      'classic',
      {
        docs: {sidebarPath: './sidebars.ts'},
        blog: false,
        theme: {customCss: './src/css/custom.css'},
      } satisfies Preset.Options,
    ],
  ],
  themes: ['@docusaurus/theme-mermaid'],
  themeConfig: {
    colorMode: {respectPrefersColorScheme: true},
    navbar: {
      title: 'Excel Translator',
      logo: {alt: 'Excel Translator', src: 'img/logo.svg'},
      items: [
        {type: 'docSidebar', sidebarId: 'guideSidebar', position: 'left', label: 'Guide'},
        {to: appUrl.startsWith('/') ? `pathname://${appUrl}` : appUrl, autoAddBaseUrl: false, target: '_self', label: 'Back to Excel Translator', position: 'right'},
        {type: 'localeDropdown', position: 'right'},
      ],
    },
    footer: {
      style: 'light',
      copyright: `Excel Translator documentation · ${new Date().getFullYear()}`,
    },
    prism: {theme: prismThemes.github, darkTheme: prismThemes.dracula},
  } satisfies Preset.ThemeConfig,
};

export default config;
