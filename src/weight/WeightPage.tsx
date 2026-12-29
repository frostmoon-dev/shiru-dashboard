import { Field, useEditing, useForm } from '../app/form';
import { foodSummary, kcal, kg, parseKcal, parseWeight, weightSummary, type Body, type Food, type Weight } from '../lib/body';
import { shortDate } from '../lib/dates';
import { book, useBook } from '../lib/store';
import { Chart } from './Chart';

const WEIGHT_ERROR = 'Write a weight in kg, like 64 or 64.5.';
const KCAL_ERROR = 'Write a whole number, like 450.';
const again = (form: HTMLFormElement, name: string) => {
  form.reset();
  (form.elements.namedItem(name) as HTMLInputElement).focus();
};

function WeighForm() {
  const { errors, submit } = useForm(
    ({ weight = '' }) => ({ weight: parseWeight(weight) === null ? WEIGHT_ERROR : undefined }),
    ({ weight = '' }, form) => {
      book.weigh(parseWeight(weight)!);
      again(form, 'weight');
    },
  );
  return (
    <form className="form form--pair" noValidate onSubmit={submit}>
      <Field id="weight" name="weight" label="Weight today, in kg" mode="decimal" errors={errors} />
      <div className="form__actions">
        <button className="btn btn--solid" type="submit">
          Write it down
        </button>
      </div>
    </form>
  );
}

function FoodForm() {
  const { errors, submit } = useForm(
    ({ amount = '' }) => ({ amount: parseKcal(amount) === null ? KCAL_ERROR : undefined }),
    ({ amount = '', note = '' }, form) => {
      book.eat(parseKcal(amount)!, note);
      again(form, 'amount');
    },
  );
  return (
    <form className="form form--pair" noValidate onSubmit={submit}>
      <Field id="food-amount" name="amount" label="Calories" mode="numeric" errors={errors} />
      <Field id="food-note" name="note" label="In what, if you like" errors={errors} />
      <button className="btn" type="submit">
        Add it
      </button>
    </form>
  );
}

function GoalsForm({ body, close }: { body: Body; close: () => void }) {
  const { errors, submit } = useForm(
    ({ goal = '', limit = '' }) => ({
      goal: goal && parseWeight(goal) === null ? WEIGHT_ERROR : undefined,
      limit: limit && parseKcal(limit) === null ? 'Write a whole number, like 1800.' : undefined,
    }),
    ({ goal = '', limit = '' }) => {
      book.setGoals(parseWeight(goal), parseKcal(limit));
      close();
    },
  );
  return (
    <form className="form" noValidate onSubmit={submit} onKeyDown={(e) => e.key === 'Escape' && close()}>
      <Field
        id="goal"
        name="goal"
        label="Goal weight, in kg"
        mode="decimal"
        errors={errors}
        start={body.goal === null ? '' : kg(body.goal)}
        focus
      />
      <Field
        id="limit"
        name="limit"
        label="Calories a day"
        mode="numeric"
        errors={errors}
        start={body.limit === null ? '' : String(body.limit)}
        hint="Leave either one empty to go without it."
      />
      <div className="form__actions">
        <button className="btn btn--solid" type="submit">
          Save the change
        </button>
        <button className="btn" type="button" onClick={close}>
          Leave it as it was
        </button>
      </div>
    </form>
  );
}

function FoodLines({ foods }: { foods: Food[] }) {
  return (
    <ul className="lines">
      {foods.map((f) => (
        <li className="line line__row" key={f.id}>
          <p className="line__words">
            {kcal(f.kcal)} kcal
            {f.note && <span className="line__step">{f.note}</span>}
          </p>
          <button
            className="link"
            type="button"
            aria-label={`Remove: ${kcal(f.kcal)} kcal${f.note && `, ${f.note}`}`}
            onClick={() => book.uneat(f.id)}
          >
            Remove
          </button>
        </li>
      ))}
    </ul>
  );
}

function WeighLines({ weights }: { weights: Weight[] }) {
  return (
    <ul className="lines">
      {weights.map((w) => {
        const day = shortDate(new Date(w.at));
        return (
          <li className="line line__row" key={w.id}>
            <p className="line__words">
              {kg(w.grams)} kg
              <span className="line__step">{day}</span>
            </p>
            <button className="link" type="button" aria-label={`Remove: ${kg(w.grams)} kg, ${day}`} onClick={() => book.unweigh(w.id)}>
              Remove
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export default function WeightPage({ now }: { now: Date }) {
  const { body } = useBook().book;
  const { editing, open, close, button } = useEditing();
  const w = weightSummary(body);
  const f = foodSummary(body, now);
  const newestFirst = [...body.weights].sort((a, z) => z.at.localeCompare(a.at));
  const left = body.limit === null ? null : body.limit - f.eaten;

  return (
    <>
      <div className="desk">
        <div className="desk__date">
          <h1>Weight</h1>
          {w.toGoal !== null && (
            <p className="quiet">
              {Math.abs(w.toGoal) < 50
                ? `At your goal of ${kg(body.goal!)} kg`
                : `${kg(w.toGoal)} kg from your goal of ${kg(body.goal!)} kg`}
            </p>
          )}
        </div>

        <section className="one" data-tone="paper" aria-labelledby="weight-title">
          <h2 className="label" id="weight-title">
            Weight now
          </h2>
          {w.last === null ? (
            <div className="one__sheet">
              <p className="one__task one__task--none">Nothing written yet.</p>
              <p>Weigh in whenever you like. There is no day you have to.</p>
            </div>
          ) : (
            <>
              {/* a new key is a new number, which settles into place */}
              <p className="sum" key={w.last.id}>
                {kg(w.last.grams)} kg
              </p>
              <p>
                {w.points.length === 1
                  ? 'The chart begins with your second weigh-in.'
                  : `Trend: ${kg(w.last.steady)} kg${
                      w.since
                        ? Math.abs(w.since.change) < 50
                          ? `, the same as on ${shortDate(new Date(w.since.at))}`
                          : `, ${w.since.change < 0 ? 'down' : 'up'} ${kg(w.since.change)} since ${shortDate(new Date(w.since.at))}`
                        : ''
                    }.`}
              </p>
              {w.points.length > 1 && <Chart points={w.points} goal={body.goal} />}
              {w.tooFast && (
                <p className="chart__aside">
                  This is quicker than the half to one kilogram a week that is usually advised. If you did not mean it to be, a doctor is
                  worth asking.
                </p>
              )}
            </>
          )}
          <WeighForm />
        </section>

        <section className="panel" aria-labelledby="food-title">
          <h2 className="label" id="food-title">
            Eaten today
          </h2>
          <p className="digits">
            {kcal(f.eaten)}
            <small> kcal</small>
          </p>
          {left !== null && (
            <p className="quiet">
              {left >= 0
                ? `${kcal(left)} left of ${kcal(body.limit!)}.`
                : `${kcal(-left)} more than ${kcal(body.limit!)}. Tomorrow starts from nothing.`}
            </p>
          )}
          <FoodForm />
          {f.again.length > 0 && (
            <div className="again" role="group" aria-labelledby="again-title">
              <p id="again-title">Add again</p>
              {f.again.map((a) => (
                <button
                  className="btn"
                  type="button"
                  key={a.note}
                  aria-label={`Add again: ${a.note}, ${kcal(a.kcal)} kcal`}
                  onClick={() => book.eat(a.kcal, a.note)}
                >
                  {a.note}, {kcal(a.kcal)}
                </button>
              ))}
            </div>
          )}
          {f.today.length > 0 && <FoodLines foods={f.today} />}
        </section>
      </div>

      <div className="wall">
        <section aria-labelledby="weighins-title">
          <h2 id="weighins-title">Weigh-ins</h2>
          {newestFirst.length === 0 ? (
            <p className="quiet">Each one you write down is listed here.</p>
          ) : (
            <WeighLines weights={newestFirst.slice(0, 5)} />
          )}
          {newestFirst.length > 5 && (
            <details>
              <summary>Earlier weigh-ins</summary>
              <WeighLines weights={newestFirst.slice(5)} />
            </details>
          )}
        </section>
        <div className="wall__stack">
          <section aria-labelledby="goals-title">
            <h2 id="goals-title">What you aim for</h2>
            {editing ? (
              <GoalsForm body={body} close={close} />
            ) : (
              <>
                <p className={body.goal === null && body.limit === null ? 'quiet' : undefined}>
                  {body.goal === null && body.limit === null
                    ? 'Nothing set, and that is fine. You can still write things down.'
                    : [body.goal !== null && `${kg(body.goal)} kg`, body.limit !== null && `${kcal(body.limit)} kcal a day`]
                        .filter(Boolean)
                        .join(', ')}
                </p>
                {body.limit !== null && body.limit < 1200 && (
                  <p className="quiet">Fewer than 1,200 kcal a day is best done with a doctor or dietitian.</p>
                )}
                <button className="btn" type="button" ref={button} onClick={open}>
                  {body.goal === null && body.limit === null ? 'Set a goal' : 'Change what you aim for'}
                </button>
              </>
            )}
          </section>
          {f.earlier.length > 0 && (
            <section aria-labelledby="days-title">
              <h2 id="days-title">Food on earlier days</h2>
              {f.earlier.map((d) => (
                <details key={d.at}>
                  <summary>
                    {shortDate(new Date(d.at))}, {kcal(d.eaten)} kcal
                  </summary>
                  <FoodLines foods={d.foods} />
                </details>
              ))}
            </section>
          )}
        </div>
      </div>
    </>
  );
}
