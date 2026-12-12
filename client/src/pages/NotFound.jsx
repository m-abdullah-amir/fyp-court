import { motion } from 'framer-motion';
import { ArrowLeft } from 'lucide-react';
import Navbar from '../components/layout/Navbar.jsx';
import Button from '../components/ui/Button.jsx';
import AgentAvatar from '../components/debate/AgentAvatar.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { spring } from '../lib/motion.js';
import styles from './NotFound.module.css';

export default function NotFound() {
  const { status } = useAuth();
  return (
    <>
      <Navbar showLinks={false} />
      <main id="main" tabIndex={-1} className={styles.main}>
        <div className={styles.inner}>
          <motion.div
            className={styles.rex}
            initial={{ opacity: 0, scale: 0.8, rotate: -8 }}
            animate={{ opacity: 1, scale: 1, rotate: 0, transition: spring }}
          >
            <div className={styles.search}>
              <AgentAvatar agentKey="skeptic" size={96} state="thinking" />
            </div>
          </motion.div>
          <p className={styles.code}>404</p>
          <h1 className={styles.title}>Even Rex couldn&apos;t find this page.</h1>
          <p className={styles.text}>
            He checked twice and asked who else already built it. The link may be old, or the page may have moved.
          </p>
          <Button to={status === 'authed' ? '/new' : '/'} size="lg" iconLeft={ArrowLeft}>
            {status === 'authed' ? 'Back to a new debate' : 'Back home'}
          </Button>
        </div>
      </main>
    </>
  );
}
