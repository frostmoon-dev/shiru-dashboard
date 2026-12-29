import { useRef, useState, type ReactNode, type SubmitEvent } from 'react';
import { dayAndMonth, shortDate } from '../lib/dates';
import { parseAmount, RM, summary, type Bill, type Money, type Spend } from '../lib/money';
import { book, useBook } from '../lib/store';

const AMOUNT_ERROR = 'Write an amount like 12 or 12.50.';
type Errors = Record<string, string | undefined>;

/** A labelled field that keeps its own words; the form around it reads them when it is sent. */
function Field(props: {
  id: string;
  label: string;
  errors: Errors;
  name: string;
  start?: string;
  mode?: 'decimal' | 'numeric';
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
function useForm(check: (words: Record<string, string>) => Errors, send: (words: Record<string, string>, form: HTMLFormElement) => void) {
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

function IncomeForm({ money, close }: { money: Money | null; close?: () => void }) {
  const { errors, submit } = useForm(
    ({ income = '', payday = '' }) => ({
      income: parseAmount(income) === null ? 'Write an amount like 3000 or 3,000.00.' : undefined,
      payday: /^\d{1,2}$/.test(payday) && +payday >= 1 && +payday <= 31 ? undefined : 'Write a day from 1 to 31.',
    }),
    ({ income = '', payday = '' }) => {
      book.setIncome(parseAmount(income)!, Number(payday));
      close?.();
    },
  );
  return (
    <form className="form" noValidate onSubmit={submit} onKeyDown={(e) => e.key === 'Escape' && close?.()}>
      <Field
        id="income"
        name="income"
        label="What comes in each payday, in RM"
        mode="decimal"
        errors={errors}
        start={money ? (money.income / 100).toFixed(2) : undefined}
        focus={close !== undefined}
      />
      <Field
        id="payday"
        name="payday"
        label="Payday, as a day of the month"
        mode="numeric"
        errors={errors}
        start={money ? String(money.payday) : undefined}
        hint="For the last day of the month, write 31."
      />
      <div className="form__actions">
        <button className="btn btn--solid" type="submit">
          {money ? 'Save the change' : 'Set it up'}
        </button>
        {close && (
          <button className="btn" type="button" onClick={close}>
            Leave it as it was
          </button>
        )}
      </div>
    </form>
  );
}

function SpendForm() {
  const { errors, submit } = useForm(
    ({ amount = '' }) => ({ amount: parseAmount(amount) === null ? AMOUNT_ERROR : undefined }),
    ({ amount = '', note = '' }, form) => {
      book.spend(parseAmount(amount)!, note);
      form.reset();
      (form.elements.namedItem('amount') as HTMLInputElement).focus();
    },
  );
  return (
    <form className="form form--pair" noValidate onSubmit={submit}>
      <Field id="spend-amount" name="amount" label="I just spent, in RM" mode="decimal" errors={errors} />
      <Field id="spend-note" name="note" label="On what, if you like" errors={errors} />
      <button className="btn btn--solid" type="submit">
        Write it down
      </button>
    </form>
  );
}

function BillForm({ bill, close }: { bill?: Bill; close?: () => void }) {
  const { errors, submit } = useForm(
    ({ name = '', amount = '' }) => ({
      name: name ? undefined : 'Give it a name first.',
      amount: parseAmount(amount) === null ? AMOUNT_ERROR : undefined,
    }),
    ({ name = '', amount = '' }, form) => {
      if (bill) book.editBill(bill.id, name, parseAmount(amount)!);
      else book.addBill(name, parseAmount(amount)!);
      if (close) return close();
      form.reset();
      (form.elements.namedItem('name') as HTMLInputElement).focus();
    },
  );
  const id = bill?.id ?? 'new';
  return (
    <form className="form form--pair" noValidate onSubmit={submit} onKeyDown={(e) => e.key === 'Escape' && close?.()}>
      <Field id={`bill-name-${id}`} name="name" label="Bill or saving" errors={errors} start={bill?.name} focus={bill !== undefined} />
      <Field
        id={`bill-amount-${id}`}
        name="amount"
        label="Each month, in RM"
        mode="decimal"
        errors={errors}
        start={bill && (bill.amount / 100).toFixed(2)}
      />
      <div className="form__actions">
        <button className="btn" type="submit">
          {bill ? 'Save the change' : 'Set it aside'}
        </button>
        {bill && (
          <>
            <button className="btn" type="button" onClick={close}>
              Leave it as it was
            </button>
            <button className="link" type="button" onClick={() => book.removeBill(bill.id)}>
              Remove
            </button>
          </>
        )}
      </div>
    </form>
  );
}

/** Swaps a button for a form, and puts the keyboard back on the button when the form closes. */
function useEditing() {
  const [editing, setEditing] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const close = () => {
    setEditing(false);
    // the button only exists again after this render
    requestAnimationFrame(() => button.current?.focus());
  };
  return { editing, open: () => setEditing(true), close, button };
}

function BillLine({ bill, paid }: { bill: Bill; paid: boolean }) {
  const { editing, open, close, button } = useEditing();
  return (
    <li className="line">
      {editing ? (
        <BillForm bill={bill} close={close} />
      ) : (
        <div className="line__row">
          <label className="tick">
            <input type="checkbox" checked={paid} onChange={(e) => book.tickBill(bill.id, e.target.checked)} />
            <span className="line__words">
              {bill.name}
              <span className="line__step">
                {RM(bill.amount)}
                {paid && ', paid'}
              </span>
            </span>
          </label>
          <button className="link" type="button" aria-label={`Change: ${bill.name}`} ref={button} onClick={open}>
            Change
          </button>
        </div>
      )}
    </li>
  );
}

function SpendLines({ spends }: { spends: Spend[] }) {
  return (
    <ul className="lines">
      {spends.map((s) => (
        <li className="line line__row" key={s.id}>
          <p className="line__words">
            {RM(s.amount)}
            <span className="line__step">{[s.note, shortDate(new Date(s.at))].filter(Boolean).join(', ')}</span>
          </p>
          <button
            className="link"
            type="button"
            aria-label={`Remove: ${RM(s.amount)}${s.note && `, ${s.note}`}`}
            onClick={() => book.unspend(s.id)}
          >
            Remove
          </button>
        </li>
      ))}
    </ul>
  );
}

const Heading = ({ children }: { children?: ReactNode }) => (
  <div className="desk__date">
    <h1>Money</h1>
    {children}
  </div>
);

export default function MoneyPage({ now }: { now: Date }) {
  const { money } = useBook().book;
  const { editing, open, close, button } = useEditing();
  if (!money) {
    return (
      <div className="desk">
        <Heading />
        <section className="one" data-tone="paper" aria-labelledby="setup-title">
          <h2 className="label" id="setup-title">
            Before anything else
          </h2>
          <div className="one__sheet">
            <p className="one__task one__task--none">Two numbers, once.</p>
            <p>From these I work out what is safe to spend. They stay in this browser.</p>
            <IncomeForm money={null} />
          </div>
        </section>
      </div>
    );
  }

  const s = summary(money, now);
  const payday = dayAndMonth(s.next);
  return (
    <>
      <div className="desk">
        <Heading>
          <p className="quiet">Payday is {s.daysLeft === 1 ? `tomorrow, ${payday}` : `${payday}, in ${s.daysLeft} days`}</p>
        </Heading>

        <section className="one" data-tone="paper" aria-labelledby="safe-title">
          <h2 className="label" id="safe-title">
            {s.safe < 0 ? 'Over by' : 'Safe to spend'}
          </h2>
          {/* a new key is a new number, which settles into place */}
          <p className="sum" key={s.safe}>
            {RM(s.safe)}
          </p>
          <p>
            {s.safe >= 0
              ? s.daysLeft === 1
                ? 'All of it is for today.'
                : `About ${RM(s.perDay)} a day until then.`
              : s.setAside > money.income
                ? 'Your bills and savings come to more than what comes in. Change one of them, or what comes in.'
                : `You have spent more than was left after bills and savings. A new month begins on ${payday}.`}
          </p>
          <SpendForm />
        </section>

        <section className="panel" aria-labelledby="bills-title">
          <h2 className="label" id="bills-title">
            Bills and savings, taken off first
          </h2>
          {money.bills.length === 0 ? (
            <p className="quiet">Nothing is set aside yet. Add rent, a phone bill, or what you want to save.</p>
          ) : (
            <>
              <p className="quiet">
                {RM(s.setAside)} each month{s.unpaid > 0 ? `, ${RM(s.unpaid)} still to pay.` : ', all paid.'}
              </p>
              <ul className="lines">
                {money.bills.map((b) => (
                  <BillLine key={b.id} bill={b} paid={s.isPaid(b)} />
                ))}
              </ul>
            </>
          )}
          <BillForm />
        </section>
      </div>

      <div className="wall">
        <section aria-labelledby="spent-title">
          <h2 id="spent-title">Spent since payday</h2>
          {s.spends.length === 0 ? (
            <p className="quiet">Nothing yet. Already spent some since payday? Write it down as one amount.</p>
          ) : (
            <>
              <p className="quiet">{RM(s.spent)} so far.</p>
              <SpendLines spends={s.spends} />
            </>
          )}
          {s.earlier.length > 0 && (
            <details>
              <summary>Before this payday</summary>
              <SpendLines spends={s.earlier} />
            </details>
          )}
        </section>
        <section aria-labelledby="income-title">
          <h2 id="income-title">What comes in</h2>
          {editing ? (
            <IncomeForm money={money} close={close} />
          ) : (
            <>
              <p>
                {RM(money.income)} each payday,{' '}
                {money.payday === 31 ? 'on the last day of the month' : `on day ${money.payday} of the month`}.
              </p>
              <button className="btn" type="button" ref={button} onClick={open}>
                Change what comes in
              </button>
            </>
          )}
        </section>
      </div>
    </>
  );
}
