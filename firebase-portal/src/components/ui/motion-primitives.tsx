import { motion, useReducedMotion, type HTMLMotionProps } from 'motion/react';
import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';

interface FadeInViewProps extends HTMLMotionProps<'div'> {
  children: ReactNode;
  delay?: number;
  yOffset?: number;
  blur?: boolean;
  className?: string;
}

export function FadeInView({
  children,
  delay = 0,
  yOffset = 14,
  className,
  ...rest
}: FadeInViewProps) {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: yOffset }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.05 }}
      transition={{
        duration: 0.36,
        delay,
        ease: [0.16, 1, 0.3, 1],
      }}
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

interface StaggerGridProps {
  children: ReactNode;
  className?: string;
  stagger?: number;
}

export function StaggerGrid({ children, className, stagger = 0.05 }: StaggerGridProps) {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.05 }}
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: stagger,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 12 },
        visible: {
          opacity: 1,
          y: 0,
          transition: {
            duration: 0.34,
            ease: [0.16, 1, 0.3, 1],
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

interface BlurFadeTextProps {
  text: string;
  as?: 'h1' | 'h2' | 'h3' | 'p' | 'span';
  className?: string;
  delay?: number;
  wordDelay?: number;
}

export function BlurFadeText({
  text,
  as = 'h1',
  className,
  delay = 0,
}: BlurFadeTextProps) {
  const prefersReduced = useReducedMotion();
  const Tag = as;

  if (prefersReduced) {
    return <Tag className={className}>{text}</Tag>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.36, delay, ease: [0.16, 1, 0.3, 1] }}
    >
      <Tag className={className}>{text}</Tag>
    </motion.div>
  );
}

interface TextMarqueeStripProps {
  items: string[];
  className?: string;
}

export function TextMarqueeStrip({ items, className }: TextMarqueeStripProps) {
  const repeated = [...items, ...items];

  return (
    <div
      className={cn(
        'w-full overflow-hidden bg-slate-50 border-y border-slate-200/80 py-3 group select-none',
        className
      )}
      aria-label="Accreditation and departure highlights"
    >
      <div className="animate-marquee-track flex items-center gap-8 px-4">
        {repeated.map((item, idx) => (
          <div key={`${item}-${idx}`} className="flex items-center gap-8 shrink-0">
            <span className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-600 whitespace-nowrap">
              {item}
            </span>
            <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-secondary/50 shrink-0" />
          </div>
        ))}
      </div>
    </div>
  );
}
