import type {ReactNode} from 'react';
import Link from '@docusaurus/Link';
import Layout from '@theme/Layout';
import Heading from '@theme/Heading';

import styles from './index.module.css';

export default function Home(): ReactNode {
  return (
    <Layout
      title="Documentation"
      description="User guides and technical documentation for Excel Translator.">
      <header className={`hero hero--primary ${styles.heroBanner}`}>
        <div className="container">
          <Heading as="h1" className="hero__title">Excel Translator</Heading>
          <p className="hero__subtitle">User guides, system reference, and technical documentation</p>
          <div className={styles.buttons}>
            <Link className="button button--secondary button--lg" to="/docs/">
              Open documentation
            </Link>
          </div>
        </div>
      </header>
    </Layout>
  );
}
