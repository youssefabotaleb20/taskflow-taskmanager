import { useDeferredValue, useEffect, useRef, useState, type FormEvent, type RefObject } from "react";
import { Link, Outlet, useParams } from "react-router-dom";
import { useAddMember, useCreateTask, useProject, useTasks, useUpdateTask, type TaskFilters } from "../lib/queries";
import { useAuth } from "../lib/auth";
import { STATUSES, STATUS_LABELS, type Project, type Task, type TaskStatus } from "../lib/types";
import { formatDate, isOverdue } from "../lib/format";
import { ProjectSettings } from "../components/ProjectSettings";
import { useFlip } from "../lib/motion";
import { useTitle } from "../lib/title";
import {
  Alert,
  Avatar,
  Button,
  CommentIcon,
  DoneCheck,
  Loading,
  Priority,
  ProgressBar,
  STATUS_COLORS,
  TextField,
} from "../components/ui";
import { cx } from "../lib/cx";

export function ProjectPage() {
  const { projectId = "" } = useParams();
  const { data, isPending, error } = useProject(projectId);
  const [search, setSearch] = useState("");
  const [assignee, setAssignee] = useState("");
  const [priority, setPriority] = useState<TaskFilters["priority"]>("");
  const q = useDeferredValue(search.trim());
  useTitle(data?.project.name);

  if (isPending) return <Loading label="Loading project" />;
  if (error) return <Alert>{error.status === 404 ? "This project doesn't exist or you're not a member." : error.message}</Alert>;

  const { project, taskCounts } = data;
  const total = taskCounts.todo + taskCounts.in_progress + taskCounts.done;

  return (
    <div>
      <nav aria-label="Breadcrumb" className="mb-3 text-sm">
        <Link to="/" className="font-medium text-ink-soft underline underline-offset-3 hover:text-ink">
          All projects
        </Link>
      </nav>
      <div className="mb-7 grid gap-x-10 gap-y-5 md:grid-cols-[1fr_auto] md:items-start">
        <div className="min-w-0">
          <h1 className="text-3xl font-bold tracking-tight text-balance wrap-anywhere sm:text-4xl">{project.name}</h1>
          {project.description && <p className="mt-2 max-w-2xl wrap-anywhere text-ink-soft">{project.description}</p>}
        </div>
        <Members project={project} />
        <div className="md:col-span-2">
          <ProgressBar counts={taskCounts} />
          <p className="mt-2 text-sm font-medium text-ink-soft">
            {total === 0 ? "No tasks yet" : `${taskCounts.done} of ${total} tasks done`}
          </p>
        </div>
      </div>

      <div className="mb-5 grid grid-cols-2 gap-2 sm:flex sm:gap-3" role="search">
        <label className="sr-only" htmlFor="task-search">
          Search tasks
        </label>
        <input
          id="task-search"
          type="search"
          placeholder="Search tasks"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="control col-span-2 sm:w-64"
        />
        <label className="sr-only" htmlFor="filter-assignee">
          Filter by assignee
        </label>
        <select
          id="filter-assignee"
          value={assignee}
          onChange={(e) => setAssignee(e.target.value)}
          className="control sm:w-auto"
        >
          <option value="">Everyone</option>
          <option value="me">Assigned to me</option>
          <option value="none">Unassigned</option>
        </select>
        <label className="sr-only" htmlFor="filter-priority">
          Filter by priority
        </label>
        <select
          id="filter-priority"
          value={priority}
          onChange={(e) => setPriority(e.target.value as TaskFilters["priority"])}
          className="control sm:w-auto"
        >
          <option value="">Any priority</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
      </div>

      <Board projectId={project.id} filters={{ q, assignee, priority }} />
      <Outlet context={{ project }} />
    </div>
  );
}

function Board({ projectId, filters }: { projectId: string; filters: TaskFilters }) {
  const { data, isPending, error } = useTasks(projectId, filters);
  const update = useUpdateTask(projectId);
  const [dragged, setDragged] = useState<Task | null>(null);
  const [overLane, setOverLane] = useState<TaskStatus | null>(null);
  const droppedTask = useRef<string | null>(null);
  const boardRef = useFlip<HTMLDivElement>(droppedTask);
  const movedTask = useRef<string | null>(null);
  if (isPending) return <Loading label="Loading tasks" />;
  if (error) return <Alert>{error.message}</Alert>;

  const byStatus = Object.fromEntries(STATUSES.map((s) => [s, data.data.filter((t) => t.status === s)])) as Record<
    TaskStatus,
    Task[]
  >;
  function endDrag() {
    setDragged(null);
    setOverLane(null);
  }

  function onDrop(status: TaskStatus) {
    if (dragged && dragged.status !== status) {
      droppedTask.current = dragged.id;
      update.mutate({ id: dragged.id, status });
    }
    endDrag();
  }

  const filtered = Boolean(filters.q || filters.assignee || filters.priority);

  return (
    <>
      {update.error && (
        <div className="mb-4">
          <Alert>The task wasn't moved. {update.error.message}</Alert>
        </div>
      )}
      <div ref={boardRef} className="relative grid items-start gap-3 md:grid-cols-3 md:items-stretch md:gap-4">
        {STATUSES.map((status) => (
          <section
            key={status}
            aria-labelledby={`col-${status}`}
            onDragOver={(e) => {
              // Only cards from this board can be dropped, not files or text from elsewhere.
              if (!dragged) return;
              e.preventDefault();
              e.dataTransfer.dropEffect = "move";
              if (overLane !== status) setOverLane(status);
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOverLane(null);
            }}
            onDrop={(e) => {
              if (!dragged) return;
              e.preventDefault();
              onDrop(status);
            }}
            className={cx(
              "flex min-w-0 flex-col rounded-lg p-3 transition-colors md:min-h-[24rem]",
              !dragged || dragged.status === status
                ? "bg-lane"
                : overLane === status
                  ? "bg-done/25 outline-2 outline-pine"
                  : "bg-lane outline-2 outline-todo outline-dashed",
            )}
          >
            <h2 id={`col-${status}`} className="mb-3 flex items-center gap-2 px-1 font-semibold">
              <span className={cx("h-4.5 w-2 rounded-xs", STATUS_COLORS[status])} aria-hidden="true" />
              {STATUS_LABELS[status]}
              <span className="ml-auto text-sm font-medium text-ink-soft tabular-nums">{byStatus[status].length}</span>
            </h2>
            {status === "todo" && <QuickAdd projectId={projectId} />}
            <ul className="space-y-2">
              {byStatus[status].map((task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  movedTask={movedTask}
                  dragging={dragged?.id === task.id}
                  onDragStart={() => setDragged(task)}
                  onDragEnd={endDrag}
                  onMove={(next) => update.mutate({ id: task.id, status: next })}
                />
              ))}
            </ul>
            {byStatus[status].length === 0 && (
              <p className="px-1 py-3 text-sm text-ink-soft">
                {filtered ? "No matching tasks" : EMPTY_LANE[status]}
              </p>
            )}
          </section>
        ))}
      </div>
      {data.total > data.data.length && (
        <p className="mt-4 text-sm text-ink-soft">
          Showing the newest {data.data.length} of {data.total} tasks. Search to find older ones.
        </p>
      )}
    </>
  );
}

const EMPTY_LANE: Record<TaskStatus, string> = {
  todo: "Nothing waiting. Add a task above.",
  in_progress: "Nobody has started anything yet.",
  done: "Finished tasks land here.",
};

function QuickAdd({ projectId }: { projectId: string }) {
  const create = useCreateTask(projectId);
  const [title, setTitle] = useState("");

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim() || create.isPending) return;
    await create.mutateAsync({ title: title.trim() });
    setTitle("");
  }

  return (
    <form onSubmit={(e) => void onSubmit(e).catch(() => undefined)} className="mb-3 space-y-2" aria-label="Add task">
      <div className="flex gap-2">
        <label htmlFor="new-task" className="sr-only">
          New task title
        </label>
        <input
          id="new-task"
          value={title}
          maxLength={200}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Add a task"
          className="control min-w-0 flex-1"
        />
        <Button type="submit" loading={create.isPending} disabled={!title.trim()} className="disabled:bg-white/60">
          Add
        </Button>
      </div>
      {create.error && <Alert>{create.error.message}</Alert>}
    </form>
  );
}

interface TaskCardProps {
  task: Task;
  onMove: (status: TaskStatus) => void;
  /** The task just moved from its own menu. Its card remounts in another lane and takes focus back. */
  movedTask: RefObject<string | null>;
  dragging: boolean;
  onDragStart: () => void;
  onDragEnd: () => void;
}

function TaskCard({ task, onMove, movedTask, dragging, onDragStart, onDragEnd }: TaskCardProps) {
  const overdue = isOverdue(task.dueDate, task.status);
  const done = task.status === "done";
  const selectRef = useRef<HTMLSelectElement>(null);

  useEffect(() => {
    if (movedTask.current !== task.id) return;
    movedTask.current = null;
    selectRef.current?.focus({ preventScroll: true });
  }, [movedTask, task.id]);

  return (
    <li
      data-flip={task.id}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", task.title);
        onDragStart();
      }}
      onDragEnd={onDragEnd}
      className={cx(
        "relative cursor-grab rounded-md bg-white p-3.5 shadow-[0_1px_0_var(--color-line)] transition hover:shadow-[0_6px_16px_-6px_rgb(18_48_43/0.35)] active:cursor-grabbing",
        dragging && "opacity-40",
      )}
    >
      <div className="flex items-start gap-2">
        {done && <DoneCheck className="mt-0.5" />}
        <Link
          id={`task-link-${task.id}`}
          to={`tasks/${task.id}`}
          draggable={false}
          className={cx(
            "min-w-0 leading-snug font-medium wrap-anywhere transition-colors hover:text-pine",
            done && "text-ink-soft",
          )}
        >
          {task.title}
        </Link>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-ink-soft">
        <Priority priority={task.priority} />
        {task.dueDate && (
          <span className={cx(overdue && "font-semibold text-alert")}>
            {overdue ? "Overdue, " : "Due "}
            {formatDate(task.dueDate)}
          </span>
        )}
        {task.commentCount > 0 && (
          <span className="inline-flex items-center gap-1">
            <CommentIcon />
            {task.commentCount}
            <span className="sr-only">{task.commentCount === 1 ? "comment" : "comments"}</span>
          </span>
        )}
        <span className="ml-auto flex items-center gap-2">
          {task.assignee && <Avatar user={task.assignee} />}
          <label className="sr-only" htmlFor={`status-${task.id}`}>
            Status of {task.title}
          </label>
          <select
            ref={selectRef}
            id={`status-${task.id}`}
            value={task.status}
            onChange={(e) => {
              movedTask.current = task.id;
              onMove(e.target.value as TaskStatus);
            }}
            className="control w-auto cursor-pointer py-1 pl-2 text-base sm:text-xs"
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </span>
      </div>
    </li>
  );
}

function Members({ project }: { project: Project }) {
  const { user } = useAuth();
  const addMember = useAddMember(project.id);
  const [open, setOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const isOwner = user?.id === project.owner.id;

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const email = String(new FormData(form).get("email")).trim();
    if (!email) return;
    await addMember.mutateAsync(email);
    form.reset();
  }

  return (
    <div className="flex flex-col gap-3 md:items-end">
      <div className="flex items-center gap-3">
        <ul className="flex flex-wrap -space-x-1.5" aria-label="Members">
          {project.members.map((m) => (
            <li key={m.id} className="animate-rise rounded-full ring-2 ring-canvas">
              <Avatar user={m} size="md" />
              <span className="sr-only">{m.name}</span>
            </li>
          ))}
        </ul>
        {isOwner && (
          <Button variant="secondary" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
            Invite
          </Button>
        )}
        <Button variant="secondary" onClick={() => setSettingsOpen(true)}>
          Settings
        </Button>
      </div>
      {settingsOpen && <ProjectSettings project={project} onClose={() => setSettingsOpen(false)} />}
      {open && isOwner && (
        <form
          onSubmit={(e) => void onSubmit(e).catch(() => undefined)}
          className="flex w-full max-w-sm animate-rise items-start gap-2 md:w-96"
          aria-label="Invite member"
        >
          <TextField
            label="Member email"
            name="email"
            type="email"
            placeholder="teammate@example.com"
            className="flex-1"
            hint={user?.demoExpiresAt ? "In the demo, try lina@taskflow.example" : "They need a TaskFlow account first"}
            error={addMember.error?.message}
          />
          <Button type="submit" className="mt-6.5" loading={addMember.isPending}>
            Add
          </Button>
        </form>
      )}
    </div>
  );
}
