import type {SidebarsConfig} from '@docusaurus/plugin-content-docs';

const sidebars: SidebarsConfig = {
  guideSidebar: [
    'intro',
    'getting-started',
    {
      type: 'category',
      label: 'User guide',
      items: [
        'user-guide/translate-workbook',
        'user-guide/vocabulary',
        'user-guide/translation-history',
        'user-guide/system-settings',
        'user-guide/workbook-output',
      ],
    },
    {
      type: 'category',
      label: 'System reference',
      items: ['reference/access-control', 'reference/file-handling', 'reference/architecture'],
    },
  ],
};

export default sidebars;
