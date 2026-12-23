import {themes as prismThemes} from 'prism-react-renderer';
import type {Config} from '@docusaurus/types';
import type * as Preset from '@docusaurus/preset-classic';
import type {ThemeConfig as MermaidThemeConfig} from '@docusaurus/theme-mermaid';

const appUrl = process.env.EXCEL_TRANSLATOR_APP_URL ?? '/excel-convert/';

const config: Config = {
  title: 'Excel Translator',
  tagline: 'User and technical documentation',
  favicon: 'img/translation-system-mark.svg',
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
      logo: {alt: 'Excel Translator translation mark', src: 'img/translation-system-mark.svg'},
      items: [
        {type: 'docSidebar', sidebarId: 'userSidebar', position: 'left', label: 'User guide'},
        {type: 'docSidebar', sidebarId: 'technicalSidebar', position: 'left', label: 'Technical reference'},
        {to: appUrl.startsWith('/') ? `pathname://${appUrl}` : appUrl, autoAddBaseUrl: false, target: '_self', label: 'Back to Excel Translator', position: 'right'},
        {type: 'localeDropdown', position: 'right'},
      ],
    },
    mermaid: {
      theme: {light: 'forest', dark: 'dark'},
      options: {
        fontFamily: 'Poppins, "Noto Sans JP", "Yu Gothic", system-ui, sans-serif',
        flowchart: {
          htmlLabels: true,
          useMaxWidth: true,
          diagramPadding: 24,
          nodeSpacing: 70,
          rankSpacing: 65,
          padding: 18,
          wrappingWidth: 180,
        },
      },
    },
    footer: {
      style: 'light',
      copyright: `Excel Translator documentation · ${new Date().getFullYear()}`,
    },
    prism: {theme: prismThemes.github, darkTheme: prismThemes.dracula},
  } satisfies Preset.ThemeConfig & MermaidThemeConfig,
};

export default config;
