import type {SidebarsConfig} from '@docusaurus/plugin-content-docs';

const sidebars: SidebarsConfig = {
  userSidebar: [
    'intro',
    'getting-started',
    {
      type: 'category',
      label: 'User guide',
      items: [
        'user-guide/translate-workbook',
        'user-guide/vocabulary',
        'user-guide/translation-history',
        'user-guide/notifications',
        'user-guide/profile',
        'user-guide/system-settings',
        'user-guide/workbook-output',
      ],
    },
  ],
  technicalSidebar: [
    {
      type: 'category',
      label: 'Technical reference',
      items: [
        'reference/access-control',
        'reference/file-handling',
        'reference/architecture',
        'reference/database-design',
        'reference/bill-of-materials',
        'reference/development-and-deployment',
      ],
    },
  ],
};

export default sidebars;
