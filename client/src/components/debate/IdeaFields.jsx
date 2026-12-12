import Input from '../ui/Input.jsx';
import Textarea from '../ui/Textarea.jsx';
import Select from '../ui/Select.jsx';
import { DOMAINS, IDEA_RULES } from '../../lib/validators.js';
import styles from './IdeaFields.module.css';

const DOMAIN_OPTIONS = [{ value: '', label: 'Choose a domain' }, ...DOMAINS];

/**
 * The five idea fields (Section 2.3), shared by the New Debate form and the re-run modal.
 * `errors` holds messages only for fields the user has touched (or after a submit attempt).
 */
export default function IdeaFields({ values, errors = {}, onChange, onBlur, idPrefix = 'idea', disabled = false }) {
  const bind = (name) => ({
    id: `${idPrefix}-${name}`,
    name,
    value: values[name],
    error: errors[name],
    disabled,
    onChange: (e) => onChange(name, e.target.value),
    onBlur: () => onBlur?.(name),
  });

  return (
    <div className={styles.fields}>
      <Input
        {...bind('title')}
        label="Project title"
        placeholder="Smart Attendance using Face Recognition"
        maxLength={IDEA_RULES.title.max + 20}
        autoComplete="off"
      />
      <Textarea
        {...bind('problem')}
        label="Problem it solves"
        placeholder="Manual attendance wastes 10 minutes of every lecture and is easy to fake..."
        maxLength={IDEA_RULES.problem.max}
        rows={5}
      />
      <div className={styles.row}>
        <Input
          {...bind('targetUsers')}
          label="Target users"
          placeholder="University teachers and students"
          autoComplete="off"
        />
        <Input
          {...bind('techStack')}
          label="Planned technologies"
          placeholder="React, Node.js, Python, OpenCV, PostgreSQL"
          autoComplete="off"
        />
      </div>
      <Select {...bind('domain')} label="Domain" options={DOMAIN_OPTIONS} />
    </div>
  );
}
