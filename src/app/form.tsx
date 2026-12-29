import { useRef, useState, type SubmitEvent } from 'react';

export type Errors = Record<string, string | undefined>;

/** A labelled field that keeps its own words; the form around it reads them when it is sent. */
export function Field(props: {
  id: string;
  label: string;
  errors: Errors;
  name: string;
  start?: string;
  mode?: 'decimal' | 'numeric';
  type?: 'date' | 'time';
  hint?: string;
  /** For a form that opens in place of the button just pressed. */
  focus?: boolean;
}) {
  const error = props.errors[props.name];
  const described = [error && `${props.id}-error`, props.hint && `${props.id}-hint`].filter(Boolean).join(' ');
  return (
    <div className="field">
      <label htmlFor={props.id}>{props.label}</label>
      <input
        id={props.id}
        name={props.name}
        type={props.type}
        defaultValue={props.start}
        inputMode={props.mode}
        autoFocus={props.focus}
        autoComplete="off"
        aria-invalid={error !== undefined}
        aria-describedby={described || undefined}
      />
      {props.hint && (
        <p className="field__hint" id={`${props.id}-hint`}>
          {props.hint}
        </p>
      )}
      {error && (
        <p className="error" id={`${props.id}-error`}>
          {error}
        </p>
      )}
    </div>
  );
}

/** Checks what was typed, puts the cursor on the first mistake, and hands over the words when there is none. */
export function useForm(
  check: (words: Record<string, string>) => Errors,
  send: (words: Record<string, string>, form: HTMLFormElement) => void,
) {
  const [errors, setErrors] = useState<Errors>({});
  const submit = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const words = Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, String(v).trim()]));
    const found = check(words);
    setErrors(found);
    const wrong = Object.keys(found).find((k) => found[k]);
    if (wrong) (form.elements.namedItem(wrong) as HTMLInputElement).focus();
    else send(words, form);
  };
  return { errors, submit };
}

/** Swaps a button for a form, and puts the keyboard back on the button when the form closes. */
export function useEditing() {
  const [editing, setEditing] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const close = () => {
    setEditing(false);
    // the button only exists again after this render
    requestAnimationFrame(() => button.current?.focus());
  };
  return { editing, open: () => setEditing(true), close, button };
}
