import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { api } from "./api";
import type { Comment, Page, Project, Task, TaskPriority, TaskStatus } from "./types";

export const keys = {
  projects: ["projects"] as const,
  project: (id: string) => ["projects", id] as const,
  tasks: (projectId: string, filters: TaskFilters) => ["projects", projectId, "tasks", filters] as const,
  allTasks: (projectId: string) => ["projects", projectId, "tasks"] as const,
  task: (id: string) => ["tasks", id] as const,
  comments: (taskId: string) => ["tasks", taskId, "comments"] as const,
};

export interface TaskFilters {
  q?: string;
  assignee?: string;
  priority?: TaskPriority | "";
}

export interface TaskInput {
  title?: string;
  description?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  assignee?: string | null;
  dueDate?: string | null;
}

interface ProjectDetails {
  project: Project;
  taskCounts: Record<TaskStatus, number>;
}

export function useProjects() {
  return useQuery({ queryKey: keys.projects, queryFn: () => api<Page<Project>>("/projects", { query: { limit: 100 } }) });
}

export function useProject(id: string) {
  return useQuery({
    queryKey: keys.project(id),
    queryFn: () => api<ProjectDetails>(`/projects/${id}`),
  });
}

export function useCreateProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { name: string; description?: string }) =>
      api<{ project: Project }>("/projects", { method: "POST", body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.projects }),
  });
}

export function useUpdateProject(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { name: string; description: string }) =>
      api<unknown>(`/projects/${projectId}`, { method: "PATCH", body }),
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: keys.project(projectId), exact: true }),
        qc.invalidateQueries({ queryKey: keys.projects, exact: true }),
      ]),
  });
}

/** Marks a project you can no longer open as stale, without refetching it while its page is still showing. */
function forgetProject(qc: QueryClient, projectId: string) {
  qc.invalidateQueries({ queryKey: keys.project(projectId), refetchType: "none" });
  qc.invalidateQueries({ queryKey: keys.projects, exact: true });
}

export function useDeleteProject(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api<void>(`/projects/${projectId}`, { method: "DELETE" }),
    onSuccess: () => forgetProject(qc, projectId),
  });
}

export function useRemoveMember(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ userId }: { userId: string; leaving: boolean }) =>
      api<void>(`/projects/${projectId}/members/${userId}`, { method: "DELETE" }),
    onSuccess: (_data, { leaving }) => {
      if (leaving) return forgetProject(qc, projectId);
      // The project's own key also covers its task lists, where the person was just unassigned.
      qc.invalidateQueries({ queryKey: keys.project(projectId) });
      qc.invalidateQueries({ queryKey: keys.projects, exact: true });
    },
  });
}

export function useAddMember(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (email: string) =>
      api<{ project: Project }>(`/projects/${projectId}/members`, { method: "POST", body: { email } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.project(projectId) });
      qc.invalidateQueries({ queryKey: keys.projects, exact: true });
    },
  });
}

export function useTasks(projectId: string, filters: TaskFilters) {
  return useQuery({
    queryKey: keys.tasks(projectId, filters),
    queryFn: () =>
      api<Page<Task>>(`/projects/${projectId}/tasks`, {
        query: { limit: 100, sort: "-createdAt", q: filters.q, assignee: filters.assignee, priority: filters.priority },
      }),
    // Keep the board on screen while a new search or filter loads.
    placeholderData: (previous, query) => (query?.queryKey[1] === projectId ? previous : undefined),
  });
}

export function useCreateTask(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: TaskInput) => api<{ task: Task }>(`/projects/${projectId}/tasks`, { method: "POST", body }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.allTasks(projectId) });
      qc.invalidateQueries({ queryKey: keys.project(projectId), exact: true });
      qc.invalidateQueries({ queryKey: keys.projects, exact: true });
    },
  });
}

export function useTask(id: string) {
  return useQuery({ queryKey: keys.task(id), queryFn: () => api<{ task: Task }>(`/tasks/${id}`) });
}

export function useUpdateTask(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: TaskInput & { id: string }) =>
      api<{ task: Task }>(`/tasks/${id}`, { method: "PATCH", body }),
    // Show the change at once and roll it back if the server refuses it.
    onMutate: async ({ id, assignee, ...changes }) => {
      await qc.cancelQueries({ queryKey: keys.project(projectId) });
      await qc.cancelQueries({ queryKey: keys.task(id), exact: true });
      const snapshot = [
        ...qc.getQueriesData({ queryKey: keys.project(projectId) }),
        ...qc.getQueriesData({ queryKey: keys.task(id), exact: true }),
      ];
      const project = qc.getQueryData<ProjectDetails>(keys.project(projectId));
      const patch: Partial<Task> = { ...changes };
      if (assignee !== undefined) patch.assignee = project?.project.members.find((m) => m.id === assignee) ?? null;

      const lists = qc.getQueriesData<Page<Task>>({ queryKey: keys.allTasks(projectId) });
      const current =
        qc.getQueryData<{ task: Task }>(keys.task(id))?.task ??
        lists.flatMap(([, list]) => list?.data ?? []).find((t) => t.id === id);

      qc.setQueryData<{ task: Task }>(keys.task(id), (old) => old && { task: { ...old.task, ...patch } });
      qc.setQueriesData<Page<Task>>(
        { queryKey: keys.allTasks(projectId) },
        (old) => old && { ...old, data: old.data.map((t) => (t.id === id ? { ...t, ...patch } : t)) },
      );
      if (project && current && changes.status && changes.status !== current.status) {
        const taskCounts = { ...project.taskCounts };
        taskCounts[current.status] -= 1;
        taskCounts[changes.status] += 1;
        qc.setQueryData<ProjectDetails>(keys.project(projectId), { ...project, taskCounts });
      }
      return { snapshot };
    },
    onError: (_err, _vars, context) => {
      context?.snapshot.forEach(([key, data]) => qc.setQueryData(key, data));
    },
    onSettled: (_data, _err, { id }) => {
      qc.invalidateQueries({ queryKey: keys.task(id), exact: true });
      qc.invalidateQueries({ queryKey: keys.allTasks(projectId) });
      qc.invalidateQueries({ queryKey: keys.project(projectId), exact: true });
      qc.invalidateQueries({ queryKey: keys.projects, exact: true });
    },
  });
}

export function useDeleteTask(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/tasks/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.allTasks(projectId) });
      qc.invalidateQueries({ queryKey: keys.project(projectId), exact: true });
      qc.invalidateQueries({ queryKey: keys.projects, exact: true });
    },
  });
}

export function useComments(taskId: string) {
  return useQuery({
    queryKey: keys.comments(taskId),
    queryFn: () => api<Page<Comment>>(`/tasks/${taskId}/comments`, { query: { limit: 100 } }),
  });
}

export function useAddComment(taskId: string, projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: string) =>
      api<{ comment: Comment }>(`/tasks/${taskId}/comments`, { method: "POST", body: { body } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.comments(taskId) });
      qc.invalidateQueries({ queryKey: keys.task(taskId) });
      qc.invalidateQueries({ queryKey: keys.allTasks(projectId) });
    },
  });
}
