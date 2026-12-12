import { motion } from 'framer-motion';
import { pageVariants } from '../../lib/motion.js';

/** Wraps a route: fade + 12px slide up on enter, fade + 8px slide on exit (used inside AnimatePresence). */
export default function PageTransition({ children, className }) {
  return (
    <motion.div
      className={className}
      style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
    >
      {children}
    </motion.div>
  );
}
