import type { TemplateId } from '../domain/estimate.ts';
import { TEMPLATES } from '../domain/templates.ts';

type Props = { first: boolean; onPick: (templateId: TemplateId) => void };

export function TemplatePicker({ first, onPick }: Props) {
  return (
    <section className="templates" aria-labelledby="templates-heading">
      <h2 id="templates-heading">{first ? 'What data work do you need to price?' : 'Add another Data Pipeline'}</h2>
      <p className="muted">Pick the closest match. You can adjust everything afterwards.</p>
      <div className="template-grid">
        {Object.values(TEMPLATES).map((t) => (
          <button key={t.id} type="button" className="template" onClick={() => onPick(t.id)}>
            <span className="template-name">{t.name}</span>
            <span className="template-description">{t.description}</span>
            <span className="template-example">{t.example}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
