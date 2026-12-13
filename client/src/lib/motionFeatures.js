// Framer Motion's animation features (including layout animations), loaded after the first paint.
// App.jsx wraps the app in <LazyMotion features={...} strict>, so every component uses `m.*`.
import { domMax } from 'framer-motion';

export default domMax;
