import type { ChoiceCopy } from './copy.ts';

type Props<T extends string> = {
  legend: string;
  name: string;
  value: T;
  options: readonly T[];
  copy: Record<T, ChoiceCopy>;
  onChange: (value: T) => void;
};

/** A question with a few plain-language answers, each with an example. */
export function Choice<T extends string>({ legend, name, value, options, copy, onChange }: Props<T>) {
  return (
    <fieldset className="choice">
      <legend>{legend}</legend>
      <div className="choice-options">
        {options.map((option) => (
          <label key={option} className={option === value ? 'choice-option is-selected' : 'choice-option'}>
            <input
              type="radio"
              name={name}
              value={option}
              checked={option === value}
              onChange={() => onChange(option)}
            />
            <span className="choice-label">{copy[option].label}</span>
            <span className="choice-hint">{copy[option].hint}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
