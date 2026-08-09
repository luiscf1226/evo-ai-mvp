'use client';

import { MotionConfig, motion, useScroll, useTransform } from 'motion/react';
import type { ReactNode } from 'react';

export function HeroMotion({ children }: { children: ReactNode }) {
  const { scrollY } = useScroll();
  const imageY = useTransform(scrollY, [0, 760], [0, 68]);
  const orbitY = useTransform(scrollY, [0, 760], [0, -38]);

  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        className="hero-stage"
        initial={false}
        animate={{ opacity: [0, 1], scale: [0.96, 1], y: [26, 0] }}
        transition={{ duration: 0.9, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
      >
        <motion.div className="hero-stage__content" style={{ y: imageY }}>
          {children}
        </motion.div>
        <motion.div className="hero-chip hero-chip--top" style={{ y: orbitY }}>
          <span className="hero-chip__icon">✦</span>
          <span>
            <strong>+20 XP</strong>
            por avanzar
          </span>
        </motion.div>
        <motion.div className="hero-chip hero-chip--bottom" style={{ y: orbitY }}>
          <span className="hero-chip__pulse" />
          <span>
            <strong>Misión lista</strong>
            10 min · Salud
          </span>
        </motion.div>
      </motion.div>
    </MotionConfig>
  );
}

export function Reveal({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        className={className}
        initial={false}
        whileInView={{ opacity: [0, 1], y: [34, 0] }}
        viewport={{ once: true, margin: '-12% 0px -8%' }}
        transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
      >
        {children}
      </motion.div>
    </MotionConfig>
  );
}
