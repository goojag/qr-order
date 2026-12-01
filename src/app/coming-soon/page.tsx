import type { Metadata } from 'next';
import { siteConfig } from './config/site';
import { ComingSoonHero } from './components/ComingSoonHero/ComingSoonHero';
import styles from './coming-soon.module.scss';

export const metadata: Metadata = { title: siteConfig.title, description: siteConfig.description };

export default function HomePage() {
  return (
    <div className={styles.page}>
      <main className={styles.main}>
        <div className={styles.container}>
          <ComingSoonHero
            heading={siteConfig.hero.heading}
            descriptionLines={siteConfig.hero.descriptionLines}
            status={siteConfig.hero.status}
          />
        </div>
      </main>
    </div>
  );
}
