# Excel Translator documentation

The Docusaurus site contains English and Japanese user guides and system
references. From the repository root, build and serve both locales locally:

```bash
npm run docs:dev
```

Open `http://127.0.0.1:3001/excel-convert-docs/`, or use the application's
documentation link while the native development stack is running. Build without
serving with `npm run docs:build`; check site types with `npm run docs:typecheck`.
Run the localized return-link regression with
`npm --prefix project/docs-site run test:navigation`.

Remote previews must remain private to the authenticated Tailscale tailnet.
See the repository README and `project/docs/DEPLOYMENT.md` for current setup
and hosting constraints; do not enable public exposure without approval.
