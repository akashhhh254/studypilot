import { useEffect } from 'react';
import { motion } from 'motion/react';
import { GraduationCap } from 'lucide-react';

export function SplashScreen({ onComplete }: { onComplete: () => void }) {
  useEffect(() => {
    const timer = window.setTimeout(() => {
      onComplete();
    }, 1850);
    return () => window.clearTimeout(timer);
  }, [onComplete]);

  return (
    <motion.div
      initial={{ opacity: 1 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.45, ease: 'easeOut' }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-white px-6"
      aria-label="StudyPilot welcome screen"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
        className="flex flex-col items-center text-center"
      >
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-sm">
          <GraduationCap className="h-7 w-7" />
        </div>
        <h1 className="font-display text-3xl font-bold tracking-tight text-neutral-950 sm:text-4xl">
          StudyPilot
        </h1>
        <motion.p
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.25 }}
          className="mt-2 text-sm text-neutral-500"
        >
          Your Study Life, Organized. Your Future, Accelerated.
        </motion.p>
      </motion.div>
    </motion.div>
  );
}
