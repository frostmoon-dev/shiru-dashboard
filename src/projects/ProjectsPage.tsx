import { useEffect, useState } from 'react';
import { Field, useEditing, useForm } from '../app/form';
import { daysAgo } from '../lib/dates';
import { loadRepos, parseLink, projectFrom, STATUSES, type Project, type Repo, type Status } from '../lib/projects';
import { book, useBook } from '../lib/store';

const nextStep = (p: Project) => `Next: ${p.step}`;

/** The project's own addresses. They open beside the book, so a running countdown keeps its bell. */
function Links({ project: p, className }: { project: Project; className: string }) {
  const links = [
    ['Open it', p.link],
    ['See the code', p.repo && `https://github.com/${p.repo}`],
  ] as const;
  return links.map(
    ([label, href]) =>
      href && (
        <a className={className} key={label} href={href} target="_blank" rel="noreferrer" aria-label={`${label}: ${p.name}, in a new tab`}>
          {label}
        </a>
      ),
  );
}

function ProjectForm({ project, close }: { project?: Project; close: () => void }) {
  const { errors, submit } = useForm(
    ({ name = '', link = '' }) => ({
      name: name ? undefined : 'Give it a name first.',
      link: parseLink(link) === null ? 'Write a web address, like example.com.' : undefined,
    }),
    ({ name = '', link = '', step = '', status = '' }) => {
      const words = { name, step, link: parseLink(link)!, status: status as Status };
      if (project) book.changeProject(project.id, words, 'Changed.');
      else book.addProjects([{ id: crypto.randomUUID(), repo: null, pushed: null, ...words }]);
      close();
    },
  );
  const id = project?.id ?? 'new';
  return (
    <form className="form" noValidate onSubmit={submit} onKeyDown={(e) => e.key === 'Escape' && close()}>
      <Field id={`p-name-${id}`} name="name" label="Project" errors={errors} start={project?.name} focus />
      <Field id={`p-step-${id}`} name="step" label="The next small step" errors={errors} start={project?.step} />
      <Field id={`p-link-${id}`} name="link" label="Link, if it has one" errors={errors} start={project?.link} />
      <fieldset className="choices">
        <legend>How it stands</legend>
        {(Object.entries(STATUSES) as [Status, string][]).map(([value, label]) => (
          <label className="tick tick--small" key={value}>
            <input type="radio" name="status" value={value} defaultChecked={value === (project?.status ?? 'working')} />
            <span>{label}</span>
          </label>
        ))}
      </fieldset>
      <div className="form__actions">
        <button className="btn btn--solid" type="submit">
          {project ? 'Save the change' : 'Add it'}
        </button>
        <button className="btn" type="button" onClick={close}>
          {project ? 'Leave it as it was' : 'Never mind'}
        </button>
        {project && (
          <button className="link" type="button" onClick={() => book.removeProject(project.id)}>
            Remove
          </button>
        )}
      </div>
    </form>
  );
}

/** The public list from GitHub, to tick from. */
function Picker({ have, close }: { have: Project[]; close: () => void }) {
  const [repos, setRepos] = useState<Repo[] | 'asking' | 'failed'>('asking');
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());
  const ask = () => {
    setRepos('asking');
    loadRepos().then(setRepos, () => setRepos('failed'));
  };
  useEffect(ask, []);

  if (repos === 'asking')
    return (
      <p className="quiet" role="status">
        Asking GitHub.
      </p>
    );
  if (repos === 'failed')
    return (
      <div className="form" role="alert">
        <p>GitHub did not answer. Check your connection, or wait a little if you have asked many times.</p>
        <div className="form__actions">
          <button className="btn" type="button" onClick={ask}>
            Ask again
          </button>
          <button className="btn" type="button" onClick={close}>
            Never mind
          </button>
        </div>
      </div>
    );

  const left = repos.filter((r) => !have.some((p) => p.repo === r.repo));
  const tick = (repo: string) => {
    const next = new Set(ticked);
    if (!next.delete(repo)) next.add(repo);
    setTicked(next);
  };
  const add = () => {
    book.addProjects(left.filter((r) => ticked.has(r.repo)).map((r) => projectFrom(r, Date.now())));
    close();
  };
  return (
    <div className="form">
      {left.length === 0 ? (
        <p>Every public project is already here.</p>
      ) : (
        <fieldset className="choices choices--list">
          <legend>Tick the ones you care about now. The others can wait on GitHub.</legend>
          {left.map((r) => (
            <label className="tick" key={r.repo}>
              <input type="checkbox" checked={ticked.has(r.repo)} onChange={() => tick(r.repo)} />
              <span className="line__words">
                {r.name}
                <span className="line__step">
                  {r.about && `${r.about.replace(/[.\s]+$/, '')}. `}
                  Last touched {daysAgo(new Date(r.pushed), new Date())}
                </span>
              </span>
            </label>
          ))}
        </fieldset>
      )}
      <div className="form__actions form__actions--stay">
        {left.length > 0 && (
          <button className="btn btn--solid" type="button" disabled={ticked.size === 0} onClick={add}>
            {ticked.size > 1 ? `Add these ${ticked.size}` : 'Add the one I ticked'}
          </button>
        )}
        <button className="btn" type="button" onClick={close}>
          {left.length > 0 ? 'Never mind' : 'Close the list'}
        </button>
      </div>
    </div>
  );
}

function AddProjects({ have }: { have: Project[] }) {
  const [way, setWay] = useState<'github' | 'hand' | null>(null);
  const close = () => setWay(null);
  if (way === 'github') return <Picker have={have} close={close} />;
  if (way === 'hand') return <ProjectForm close={close} />;
  return (
    <>
      <p className={have.length ? 'quiet' : undefined}>
        GitHub is only asked for your public list. Your statuses and notes stay in this browser. Private projects can be added by hand.
      </p>
      <div className="form__actions">
        <button className={have.length ? 'btn' : 'btn btn--solid'} type="button" onClick={() => setWay('github')}>
          Choose from my GitHub
        </button>
        <button className="btn" type="button" onClick={() => setWay('hand')}>
          Add one by hand
        </button>
      </div>
    </>
  );
}

/** Asks for the next step on the spot, when the project in front has none. */
function StepForm({ project }: { project: Project }) {
  const { errors, submit } = useForm(
    ({ step = '' }) => ({ step: step ? undefined : 'Write a few words first.' }),
    ({ step = '' }) => book.changeProject(project.id, { step }, 'Left for next time.'),
  );
  return (
    <form className="form" noValidate onSubmit={submit}>
      <Field id="front-step" name="step" label="What is the next small step?" errors={errors} />
      <div className="form__actions">
        <button className="btn btn--solid" type="submit">
          Leave it here for me
        </button>
      </div>
    </form>
  );
}

function Front({ project: p }: { project: Project }) {
  const { editing, open, close, button } = useEditing();
  if (editing) return <ProjectForm project={p} close={close} />;
  return (
    <>
      <p className="one__task">{p.name}</p>
      {p.step ? <p>{nextStep(p)}</p> : <StepForm project={p} />}
      {p.pushed && <p className="quiet">Last touched {daysAgo(new Date(p.pushed), new Date())}.</p>}
      <div className="form__actions">
        {p.step && (
          <button className="btn btn--solid" type="button" onClick={() => book.add(`${p.name}: ${p.step}`, '')}>
            Send the step to Today
          </button>
        )}
        <Links project={p} className="btn" />
        <button className="link" type="button" aria-label={`Let it rest: ${p.name}`} onClick={() => book.restProject(p.id)}>
          Let it rest
        </button>
        <button className="link" type="button" aria-label={`Change: ${p.name}`} ref={button} onClick={open}>
          Change
        </button>
      </div>
    </>
  );
}

function ProjectLine({ project: p }: { project: Project }) {
  const { editing, open, close, button } = useEditing();
  if (editing)
    return (
      <li className="line">
        <ProjectForm project={p} close={close} />
      </li>
    );
  return (
    <li className="line">
      <p className="line__words">
        {p.name}
        {p.step && p.status !== 'finished' && <span className="line__step">{nextStep(p)}</span>}
        {p.pushed && <span className="line__step">Last touched {daysAgo(new Date(p.pushed), new Date())}</span>}
      </p>
      <div className="line__actions">
        <button
          className="link"
          type="button"
          aria-label={`${p.status === 'working' ? 'Put it in front' : 'Pick it up again'}: ${p.name}`}
          onClick={() => book.frontProject(p.id)}
        >
          {p.status === 'working' ? 'Put it in front' : 'Pick it up again'}
        </button>
        <Links project={p} className="link" />
        <button className="link" type="button" aria-label={`Change: ${p.name}`} ref={button} onClick={open}>
          Change
        </button>
      </div>
    </li>
  );
}

function Group({ id, title, empty, projects }: { id: string; title: string; empty: string; projects: Project[] }) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      {projects.length === 0 ? (
        <p className="quiet">{empty}</p>
      ) : (
        <ul className="lines">
          {projects.map((p) => (
            <ProjectLine key={p.id} project={p} />
          ))}
        </ul>
      )}
    </section>
  );
}

export default function ProjectsPage() {
  const { projects } = useBook().book;
  const [stale, setStale] = useState(false);
  const fromGitHub = projects.some((p) => p.repo);
  // brings the dates up to date, quietly; without an answer the old ones stay
  useEffect(() => {
    if (!fromGitHub) return;
    let here = true;
    loadRepos().then(
      (repos) => {
        book.dateProjects(repos);
        if (here) setStale(false);
      },
      () => here && setStale(true),
    );
    return () => {
      here = false;
    };
  }, [fromGitHub]);

  const [front, ...others] = projects.filter((p) => p.status === 'working');
  const none = projects.length === 0;
  return (
    <>
      <div className="desk">
        <div className="desk__date">
          <h1>Projects</h1>
          {stale && <p className="quiet">GitHub did not answer, so the dates may be old</p>}
        </div>

        <section className="one" data-tone="paper" aria-labelledby="front-title">
          <h2 className="label" id="front-title">
            {none ? 'Before anything else' : 'Pick up here'}
          </h2>
          <div className="one__sheet" key={front?.id ?? 'none'}>
            {none ? (
              <>
                <p className="one__task one__task--none">Which ones matter now?</p>
                <AddProjects have={projects} />
              </>
            ) : front ? (
              <Front project={front} />
            ) : (
              <>
                <p className="one__task one__task--none">All of them are resting.</p>
                <p>That is allowed. Pick one up again below when it calls you.</p>
              </>
            )}
          </div>
        </section>

        {!none && (
          <section className="panel" aria-labelledby="others-title">
            <h2 className="label" id="others-title">
              Also working on
            </h2>
            {others.length === 0 ? (
              <p className="quiet">Nothing else. One at a time is plenty.</p>
            ) : (
              <ul className="lines">
                {others.map((p) => (
                  <ProjectLine key={p.id} project={p} />
                ))}
              </ul>
            )}
          </section>
        )}
      </div>

      {!none && (
        <div className="wall">
          <Group
            id="resting-title"
            title="Resting"
            empty="Nothing is resting. When one can wait, let it rest and it moves here."
            projects={projects.filter((p) => p.status === 'resting')}
          />
          <div className="wall__stack">
            <Group
              id="finished-title"
              title="Finished"
              empty="What you finish is kept here."
              projects={projects.filter((p) => p.status === 'finished')}
            />
            <section aria-labelledby="add-title-projects">
              <h2 id="add-title-projects">Add a project</h2>
              <AddProjects have={projects} />
            </section>
          </div>
        </div>
      )}
    </>
  );
}
