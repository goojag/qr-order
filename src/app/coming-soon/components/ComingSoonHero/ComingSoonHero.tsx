import type { CSSProperties } from 'react';
import Image from 'next/image';
import { StatusBadge } from '@/app/coming-soon/components/StatusBadge/StatusBadge';
import styles from './ComingSoonHero.module.scss';

export interface ComingSoonHeroProps {
  heading: string;
  descriptionLines: readonly string[];
  status: string;
  progress?: number;
}

export function ComingSoonHero({
  heading,
  descriptionLines,
  status,
  progress = 70,
}: ComingSoonHeroProps) {
  const progressStyle = {
    '--progress': `${progress}%`,
  } as CSSProperties;

  return (
    <header className={styles.hero}>
      <div className={styles.mascotWrap}>
        <Image
          src="/coming-soon-assets/mascot-2u.svg"
          alt="2u app mascot"
          width={176}
          height={176}
          priority
          className={styles.mascot}
        />
      </div>
      <div className={styles.status}>
        <StatusBadge label={status} />
      </div>
      <h1 className={styles.heading}>{heading}</h1>
      <p className={styles.description}>
        {descriptionLines.map((line, index) => (
          <span key={line} className={styles.line}>
            {line}
            {index < descriptionLines.length - 1 ? <br /> : null}
          </span>
        ))}
      </p>
      <div
        className={styles.progressWrap}
        style={progressStyle}
        role="progressbar"
        aria-label="Development progress"
        aria-valuenow={progress}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className={styles.runnerLane} aria-hidden="true">
          <div className={styles.runnerPosition}>
            <Image
              src="/coming-soon-assets/mascot-2u-run.svg"
              alt=""
              width={44}
              height={44}
              className={styles.runner}
            />
          </div>
        </div>
        <div className={styles.progressTrack}>
          <div className={styles.progressFill} />
        </div>
        <div className={styles.progressScale} aria-hidden="true">
          <span>0%</span>
          <span>50%</span>
          <span>100%</span>
        </div>
      </div>
    </header>
  );
}
