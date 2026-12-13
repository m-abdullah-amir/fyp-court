import Input from '../ui/Input.jsx';
import Textarea from '../ui/Textarea.jsx';
import Select from '../ui/Select.jsx';
import PdfDrop from './PdfDrop.jsx';
import { DOMAINS, IDEA_RULES, NOT_DECIDED } from '../../lib/validators.js';
import styles from './IdeaFields.module.css';

const DOMAIN_OPTIONS = [{ value: '', label: 'Choose a domain' }, ...DOMAINS];

/**
 * The idea fields (Section 2.3), shared by the New Debate form and the re-run modal.
 * `errors` holds messages only for fields the user has touched (or after a submit attempt).
 * With `upload` (useDocumentUpload), the project PDF comes first; with a PDF attached the problem
 * becomes an optional note. The technologies are optional: empty means not decided yet.
 */
export default function IdeaFields({ values, errors = {}, onChange, onBlur, idPrefix = 'idea', disabled = false, upload, onRemoveDocument }) {
  const doc = values.document;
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
        placeholder="e.g. Smart campus attendance"
        maxLength={IDEA_RULES.title.max + 20}
        autoComplete="off"
      />
      {upload && (
        <div className={styles.doc}>
          <p className={styles.docLabel}>
            Project PDF <span className={styles.docHint}>(preferred)</span>
          </p>
          <PdfDrop
            compact
            id={`${idPrefix}-document`}
            document={doc}
            upload={upload}
            onRemove={onRemoveDocument}
            error={errors.document}
            disabled={disabled}
          />
        </div>
      )}
      <Textarea
        {...bind('problem')}
        label={doc ? 'A note for the panel' : 'Problem it solves'}
        labelHint={doc ? '(optional, the PDF explains it)' : upload ? '(or upload a PDF above)' : undefined}
        placeholder={doc ? 'Anything the PDF leaves out' : 'Manual attendance wastes 10 minutes of every lecture and is easy to fake...'}
        maxLength={IDEA_RULES.problem.max}
        rows={doc ? 3 : 5}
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
          labelHint="(optional)"
          placeholder={NOT_DECIDED}
          autoComplete="off"
        />
      </div>
      <Select {...bind('domain')} label="Domain" options={DOMAIN_OPTIONS} />
    </div>
  );
}
