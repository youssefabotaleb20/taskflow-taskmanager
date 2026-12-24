export type TaskStatus = "todo" | "in_progress" | "done";
export type TaskPriority = "low" | "medium" | "high";

export interface User {
  id: string;
  name: string;
  email: string;
  /** Only on demo accounts, which are deleted after this time. */
  demoExpiresAt?: string;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  owner: User;
  members: User[];
  /** Only in the project list. */
  taskCounts?: Record<TaskStatus, number>;
  createdAt: string;
  updatedAt: string;
}

export interface Task {
  id: string;
  project: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  assignee: User | null;
  dueDate: string | null;
  createdBy: User;
  commentCount: number;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Comment {
  id: string;
  task: string;
  author: User;
  body: string;
  createdAt: string;
}

export interface Page<T> {
  data: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface Tokens {
  accessToken: string;
  refreshToken: string;
}

export const STATUSES: TaskStatus[] = ["todo", "in_progress", "done"];

export const STATUS_LABELS: Record<TaskStatus, string> = {
  todo: "To do",
  in_progress: "In progress",
  done: "Done",
};

export const PRIORITY_LABELS: Record<TaskPriority, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
};
