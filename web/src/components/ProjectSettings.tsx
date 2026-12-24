import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { useDeleteProject, useRemoveMember, useUpdateProject } from "../lib/queries";
import type { Project, User } from "../lib/types";
import { Modal } from "./Modal";
import { Alert, Avatar, Button, CloseIcon, TextField } from "./ui";

/** Owners edit, delete and manage members here. Everyone else can see who's in the project and leave. */
export function ProjectSettings({ project, onClose }: { project: Project; onClose: () => void }) {
  const { user } = useAuth();
  const isOwner = user?.id === project.owner.id;

  return (
    <Modal labelledBy="project-settings-title" variant="center" onClose={onClose}>
      {(close) => (
        <>
          <div className="flex items-center justify-between py-3 pr-3 pl-5 sm:pt-5 sm:pr-5 sm:pl-7">
            <h2 id="project-settings-title" className="text-xl font-bold tracking-tight">
              Project settings
            </h2>
            <Button variant="ghost" onClick={close} aria-label="Close project settings" className="px-3">
              <CloseIcon />
            </Button>
          </div>
          <div className="space-y-7 px-5 pt-1 pb-6 sm:px-7">
            {isOwner && <DetailsForm project={project} onSaved={close} />}
            <MemberList project={project} isOwner={isOwner} currentUser={user} />
            {isOwner && <DeleteProject project={project} />}
          </div>
        </>
      )}
    </Modal>
  );
}

function DetailsForm({ project, onSaved }: { project: Project; onSaved: () => void }) {
  const update = useUpdateProject(project.id);
  const [nameError, setNameError] = useState<string>();

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const name = String(form.get("name")).trim();
    setNameError(name ? undefined : "Give the project a name");
    if (!name) return;
    await update.mutateAsync({ name, description: String(form.get("description")).trim() });
    onSaved();
  }

  return (
    <form onSubmit={(e) => void onSubmit(e).catch(() => undefined)} aria-label="Project details" className="space-y-4">
      {update.error && <Alert>{update.error.message}</Alert>}
      <TextField label="Name" name="name" defaultValue={project.name} maxLength={120} error={nameError} />
      <label className="block text-sm font-medium">
        Description
        <textarea
          name="description"
          rows={2}
          maxLength={2000}
          defaultValue={project.description}
          className="control mt-1.5 font-normal"
        />
      </label>
      <Button type="submit" loading={update.isPending}>
        Save changes
      </Button>
    </form>
  );
}

function MemberList({ project, isOwner, currentUser }: { project: Project; isOwner: boolean; currentUser: User | null }) {
  const remove = useRemoveMember(project.id);
  const navigate = useNavigate();

  async function onRemove(member: User) {
    const leaving = member.id === currentUser?.id;
    const question = leaving
      ? `Leave "${project.name}"? You'll need a new invite to come back.`
      : `Remove ${member.name}? Their tasks here become unassigned.`;
    if (!window.confirm(question)) return;
    await remove.mutateAsync({ userId: member.id, leaving });
    if (leaving) navigate("/", { replace: true });
  }

  return (
    <section aria-labelledby="members-heading">
      <h3 id="members-heading" className="mb-1 font-semibold">
        Members
      </h3>
      {remove.error && <Alert>{remove.error.message}</Alert>}
      <ul className="divide-y divide-canvas">
        {project.members.map((member) => {
          const isProjectOwner = member.id === project.owner.id;
          const canRemove = !isProjectOwner && (isOwner || member.id === currentUser?.id);
          return (
            <li key={member.id} className="flex min-h-14 items-center gap-3 py-1.5">
              <Avatar user={member} size="md" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{member.name}</p>
                <p className="truncate text-sm text-ink-soft">{isProjectOwner ? "Owner" : member.email}</p>
              </div>
              {canRemove && (
                <Button
                  variant="danger"
                  loading={remove.isPending && remove.variables?.userId === member.id}
                  onClick={() => void onRemove(member).catch(() => undefined)}
                  aria-label={isOwner ? `Remove ${member.name}` : undefined}
                >
                  {isOwner ? "Remove" : "Leave project"}
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function DeleteProject({ project }: { project: Project }) {
  const remove = useDeleteProject(project.id);
  const navigate = useNavigate();

  async function onDelete() {
    if (!window.confirm(`Delete "${project.name}" with all its tasks and comments? This can't be undone.`)) return;
    await remove.mutateAsync();
    navigate("/", { replace: true });
  }

  return (
    <div className="space-y-3 border-t border-line pt-4">
      {remove.error && <Alert>{remove.error.message}</Alert>}
      <Button
        variant="danger"
        className="-ml-4"
        loading={remove.isPending}
        onClick={() => void onDelete().catch(() => undefined)}
      >
        Delete project
      </Button>
    </div>
  );
}
