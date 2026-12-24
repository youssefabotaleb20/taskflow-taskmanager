import type { Types } from "mongoose";
import { CommentModel } from "../models/comment.js";
import { ProjectModel } from "../models/project.js";
import { TaskModel } from "../models/task.js";

const noTasks = () => ({ todo: 0, in_progress: 0, done: 0 });

/** Live task counts by status for each project id. */
export async function countTasks(projectIds: Types.ObjectId[]) {
  const rows = await TaskModel.aggregate<{ _id: { project: Types.ObjectId; status: string }; count: number }>([
    { $match: { project: { $in: projectIds }, deletedAt: null } },
    { $group: { _id: { project: "$project", status: "$status" }, count: { $sum: 1 } } },
  ]);
  const counts = new Map(projectIds.map((id) => [id.toString(), noTasks()]));
  for (const row of rows) Object.assign(counts.get(row._id.project.toString())!, { [row._id.status]: row.count });
  return counts;
}

/** Deletes projects together with their tasks and comments. */
export async function deleteProjects(projectIds: Types.ObjectId[]): Promise<void> {
  const taskIds = await TaskModel.find({ project: { $in: projectIds } }).distinct("_id");
  await Promise.all([
    CommentModel.deleteMany({ task: { $in: taskIds } }),
    TaskModel.deleteMany({ project: { $in: projectIds } }),
    ProjectModel.deleteMany({ _id: { $in: projectIds } }),
  ]);
}
