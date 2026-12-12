import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import Button from '../ui/Button.jsx';
import AgentAvatar from '../debate/AgentAvatar.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { EASE_OUT } from '../../lib/motion.js';
import styles from './CtaBand.module.css';

export default function CtaBand() {
  const { status } = useAuth();
  return (
    <section className={styles.section}>
      <div className="container">
        <motion.div
          className={styles.band}
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.7, ease: EASE_OUT }}
        >
          <span className="gradient-ring" aria-hidden="true" />
          <div className={styles.orbs} aria-hidden="true">
            <AgentAvatar agentKey="advocate" size={40} state="active" />
            <AgentAvatar agentKey="skeptic" size={40} state="active" />
            <AgentAvatar agentKey="engineer" size={40} state="active" />
            <AgentAvatar agentKey="judge" size={40} state="active" />
          </div>
          <h2 className={styles.title}>Your idea deserves a tougher audience than your group chat.</h2>
          <p className={styles.text}>Get the hard questions now, while there is still time to fix the answers.</p>
          <Button to={status === 'authed' ? '/new' : '/signup'} size="lg" iconRight={ArrowRight}>
            Start a debate
          </Button>
        </motion.div>
      </div>
    </section>
  );
}
