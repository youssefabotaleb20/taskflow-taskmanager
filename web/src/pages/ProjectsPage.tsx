import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useCreateProject, useProjects } from "../lib/queries";
import { timeAgo } from "../lib/format";
import type { TaskStatus } from "../lib/types";
import { useTitle } from "../lib/title";
import { Alert, Avatar, Button, Loading, ProgressBar, TextField } from "../components/ui";

export function ProjectsPage() {
  useTitle("Projects");
  const { data, isPending, error } = useProjects();
  const [creating, setCreating] = useState(false);

  return (
    <div>
      <div className="mb-6 flex items-center justify-between gap-3">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Projects</h1>
        {!creating && <Button onClick={() => setCreating(true)}>New project</Button>}
      </div>

      {creating && <NewProjectForm onDone={() => setCreating(false)} />}

      {isPending ? (
        <Loading label="Loading projects" />
      ) : error ? (
        <Alert>{error.message}</Alert>
      ) : data.data.length === 0 ? (
        <div className="animate-rise border-t border-line pt-8">
          <h2 className="text-xl font-semibold">No projects yet</h2>
          <p className="mt-1 max-w-md text-ink-soft">
            A project is a board with three lanes. Create one, add a few tasks, then invite people by email.
          </p>
        </div>
      ) : (
        <ul className="overflow-hidden rounded-lg bg-white">
          {data.data.map((project, i) => (
            <li
              key={project.id}
              className="animate-rise border-b border-canvas last:border-0"
              style={{ animationDelay: `${Math.min(i, 10) * 45}ms` }}
            >
              <Link
                to={`/projects/${project.id}`}
                className="group grid gap-x-6 gap-y-3 px-4 py-5 transition-colors hover:bg-pine/5 focus-visible:-outline-offset-2 sm:grid-cols-[1fr_auto] sm:items-center sm:px-6"
              >
                <div className="min-w-0">
                  <h2 className="text-lg font-semibold wrap-anywhere transition-colors group-hover:text-pine sm:text-xl">
                    {project.name}
                  </h2>
                  {project.description && (
                    <p className="mt-0.5 line-clamp-2 max-w-2xl wrap-anywhere text-ink-soft">{project.description}</p>
                  )}
                  {project.taskCounts && <ListProgress counts={project.taskCounts} />}
                </div>
                <div className="flex min-w-0 items-center gap-3 text-sm text-ink-soft sm:w-68">
                  <Avatar user={project.owner} size="md" />
                  <div className="min-w-0">
                    <p className="truncate">Owned by {project.owner.name}</p>
                    <p>
                      {project.members.length} {project.members.length === 1 ? "member" : "members"}, updated{" "}
                      {timeAgo(project.updatedAt)}
                    </p>
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ListProgress({ counts }: { counts: Record<TaskStatus, number> }) {
  const total = counts.todo + counts.in_progress + counts.done;
  if (total === 0) return <p className="mt-3 text-sm text-ink-soft">No tasks yet</p>;
  return (
    <div className="mt-3.5 flex max-w-xl items-center gap-3">
      <div className="flex-1">
        <ProgressBar counts={counts} />
      </div>
      <p className="shrink-0 text-sm text-ink-soft tabular-nums">
        {counts.done} of {total} done
      </p>
    </div>
  );
}

function NewProjectForm({ onDone }: { onDone: () => void }) {
  const create = useCreateProject();
  const [nameError, setNameError] = useState<string>();

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const name = String(form.get("name")).trim();
    if (!name) {
      setNameError("Give the project a name");
      return;
    }
    setNameError(undefined);
    await create.mutateAsync({ name, description: String(form.get("description")).trim() || undefined });
    onDone();
  }

  return (
    <form
      onSubmit={(e) => void onSubmit(e).catch(() => undefined)}
      aria-label="New project"
      className="mb-6 grid animate-rise gap-4 rounded-lg bg-white p-4 sm:grid-cols-[1fr_2fr_auto] sm:items-start sm:p-6"
    >
      <TextField label="Project name" name="name" autoFocus maxLength={120} error={nameError} />
      <TextField label="Description" name="description" placeholder="Optional" maxLength={2000} />
      <div className="flex gap-2 sm:pt-6.5">
        <Button type="submit" loading={create.isPending}>
          Create
        </Button>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
      </div>
      {create.error && (
        <div className="sm:col-span-3">
          <Alert>{create.error.message}</Alert>
        </div>
      )}
    </form>
  );
}
