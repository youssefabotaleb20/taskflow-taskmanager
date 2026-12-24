import { useState, type FormEvent } from "react";
import { useNavigate, useOutletContext, useParams } from "react-router-dom";
import { useAddComment, useComments, useDeleteTask, useTask, useUpdateTask, type TaskInput } from "../lib/queries";
import { useAuth } from "../lib/auth";
import { PRIORITY_LABELS, STATUS_LABELS, type Project, type Task, type TaskPriority, type TaskStatus } from "../lib/types";
import { timeAgo, toDateInput } from "../lib/format";
import { Modal } from "../components/Modal";
import { Alert, Avatar, Button, Loading } from "../components/ui";

const fieldClass = "control mt-1.5 font-normal";

export function TaskPanel() {
  const { taskId = "" } = useParams();
  const { project } = useOutletContext<{ project: Project }>();
  const navigate = useNavigate();
  const { data, isPending, error } = useTask(taskId);

  function onClose() {
    navigate(`/projects/${project.id}`);
    // The card may have been remounted in another lane, so the browser can't restore focus by itself.
    document.getElementById(`task-link-${taskId}`)?.focus({ preventScroll: true });
  }

  return (
    <Modal labelledBy="task-panel-title" variant="drawer" onClose={onClose}>
      {(close) => (
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between border-b border-line py-2 pr-2 pl-5 sm:pl-7">
            <h2 id="task-panel-title" className="text-sm font-medium text-ink-soft">
              Task details
            </h2>
            <Button variant="ghost" onClick={close} aria-label="Close task details" className="px-3">
              <svg viewBox="0 0 16 16" className="size-4" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
                <path d="m3.5 3.5 9 9m0-9-9 9" strokeLinecap="round" />
              </svg>
            </Button>
          </div>
          <div className="flex-1 overflow-y-auto overscroll-contain">
            {isPending ? (
              <Loading label="Loading task" />
            ) : error ? (
              <div className="p-5 sm:p-7">
                <Alert>{error.status === 404 ? "This task doesn't exist or was deleted." : error.message}</Alert>
              </div>
            ) : (
              <TaskDetails key={data.task.id} task={data.task} project={project} onDeleted={close} />
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}

function TaskDetails({ task, project, onDeleted }: { task: Task; project: Project; onDeleted: () => void }) {
  const update = useUpdateTask(project.id);
  const remove = useDeleteTask(project.id);
  const { user } = useAuth();
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description);
  const [dueDate, setDueDate] = useState(toDateInput(task.dueDate));
  const canDelete = user?.id === task.createdBy.id || user?.id === project.owner.id;

  const save = (changes: TaskInput) => update.mutate({ id: task.id, ...changes });

  function saveTitle() {
    const next = title.trim();
    setTitle(next || task.title);
    if (next && next !== task.title) save({ title: next });
  }

  function saveDueDate(value: string) {
    if (value !== toDateInput(task.dueDate)) save({ dueDate: value || null });
  }

  async function onDelete() {
    if (!window.confirm(`Delete "${task.title}"? This can't be undone.`)) return;
    await remove.mutateAsync(task.id);
    onDeleted();
  }

  return (
    <div className="space-y-6 p-5 sm:p-7">
      {update.error && <Alert>{update.error.message}</Alert>}
      <div>
        <label htmlFor="task-title" className="sr-only">
          Title
        </label>
        <input
          id="task-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={saveTitle}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
          maxLength={200}
          className="-mx-2 w-[calc(100%+1rem)] rounded-md border border-transparent px-2 py-1 text-2xl font-bold tracking-tight transition-colors hover:border-line focus:border-pine focus:outline-none"
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <label className="text-sm font-medium">
          Status
          <select
            className={fieldClass}
            value={task.status}
            onChange={(e) => save({ status: e.target.value as TaskStatus })}
          >
            {Object.entries(STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium">
          Priority
          <select
            className={fieldClass}
            value={task.priority}
            onChange={(e) => save({ priority: e.target.value as TaskPriority })}
          >
            {Object.entries(PRIORITY_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium">
          Assignee
          <select
            className={fieldClass}
            value={task.assignee?.id ?? ""}
            onChange={(e) => save({ assignee: e.target.value || null })}
          >
            <option value="">Unassigned</option>
            {project.members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium">
          Due date
          <input
            type="date"
            className={fieldClass}
            value={dueDate}
            onChange={(e) => {
              setDueDate(e.target.value);
              // While a year is being typed the value is a real date like 0002-01-05; wait for the rest.
              if (e.target.value >= "2000") saveDueDate(e.target.value);
            }}
            onBlur={() => {
              if (!dueDate || dueDate >= "2000") saveDueDate(dueDate);
              else setDueDate(toDateInput(task.dueDate));
            }}
          />
        </label>
      </div>

      <label className="block text-sm font-medium">
        Description
        <textarea
          rows={4}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          onBlur={() => description !== task.description && save({ description })}
          placeholder="What does finished look like?"
          maxLength={5000}
          className={fieldClass}
        />
      </label>

      <p className="text-sm text-ink-soft">
        Created by {task.createdBy.name} {timeAgo(task.createdAt)}
      </p>

      <Comments taskId={task.id} projectId={project.id} />

      {canDelete && (
        <div className="space-y-3 border-t border-line pt-5">
          {remove.error && <Alert>{remove.error.message}</Alert>}
          <Button variant="danger" className="-ml-4" onClick={() => void onDelete().catch(() => undefined)} loading={remove.isPending}>
            Delete task
          </Button>
        </div>
      )}
    </div>
  );
}

function Comments({ taskId, projectId }: { taskId: string; projectId: string }) {
  const { data, isPending, error } = useComments(taskId);
  const add = useAddComment(taskId, projectId);
  const [body, setBody] = useState("");

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    await add.mutateAsync(body.trim());
    setBody("");
  }

  return (
    <section aria-labelledby="comments-heading" className="border-t border-line pt-5">
      <h3 id="comments-heading" className="mb-3 font-semibold">
        Comments
      </h3>
      {isPending ? (
        <Loading label="Loading comments" />
      ) : error ? (
        <div className="mb-4">
          <Alert>{error.message}</Alert>
        </div>
      ) : data && data.data.length > 0 ? (
        <ul className="mb-4 space-y-3">
          {data.data.map((c) => (
            <li key={c.id} className="flex animate-rise gap-3">
              <Avatar user={c.author} size="md" />
              <div className="min-w-0 flex-1">
                <p className="text-sm text-ink-soft">
                  <span className="font-semibold text-ink">{c.author.name}</span> {timeAgo(c.createdAt)}
                </p>
                <p className="mt-0.5 whitespace-pre-wrap wrap-anywhere">{c.body}</p>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mb-4 text-sm text-ink-soft">No comments yet.</p>
      )}
      <form onSubmit={(e) => void onSubmit(e).catch(() => undefined)} className="space-y-2">
        <label htmlFor="new-comment" className="sr-only">
          Write a comment
        </label>
        <textarea
          id="new-comment"
          rows={2}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Write a comment"
          maxLength={2000}
          className="control"
        />
        {add.error && <Alert>{add.error.message}</Alert>}
        <Button type="submit" loading={add.isPending} disabled={!body.trim()}>
          Comment
        </Button>
      </form>
    </section>
  );
}
