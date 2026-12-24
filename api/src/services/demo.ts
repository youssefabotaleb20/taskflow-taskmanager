/** Throwaway demo accounts: each visitor gets a private copy of the sample data, deleted after a day. */
import crypto from "node:crypto";
import type { Types } from "mongoose";
import { CommentModel } from "../models/comment.js";
import { ProjectModel } from "../models/project.js";
import { RefreshTokenModel } from "../models/refreshToken.js";
import { TaskModel } from "../models/task.js";
import { UserModel, type UserDoc } from "../models/user.js";
import { deleteProjects } from "./projects.js";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
export const DEMO_LIFETIME = DAY;

/** Sample accounts use this reserved domain, so they can never belong to a real person. */
export const SAMPLE_DOMAIN = "@taskflow.example";
// Not a bcrypt hash, so no password ever matches it.
const NO_PASSWORD = "!";

const TEAMMATES = { sara: "Sara Hassan", omar: "Omar Adel", lina: "Lina Farouk" };
type Person = keyof typeof TEAMMATES | "you";

interface SampleTask {
  title: string;
  status: "todo" | "in_progress" | "done";
  priority: "low" | "medium" | "high";
  assignee?: Person;
  /** Days from today. */
  due?: number;
  description?: string;
  comments?: [Person, string][];
}

interface SampleProject {
  name: string;
  description: string;
  members: Person[];
  tasks: SampleTask[];
}

// Lina is in no project, so there's someone left to invite.
const SAMPLE_PROJECTS: SampleProject[] = [
  {
    name: "Office move",
    description: "Out of the old place by the end of the month.",
    members: ["you", "omar"],
    tasks: [
      { title: "Book the movers", status: "done", priority: "high", assignee: "omar" },
      { title: "Label the server rack cables", status: "todo", priority: "high", assignee: "you", due: 4 },
      { title: "Return the old access cards", status: "todo", priority: "low", due: 9 },
      { title: "Order four standing desks", status: "in_progress", priority: "medium", assignee: "omar", due: 6 },
    ],
  },
  {
    name: "Website relaunch",
    description: "Redesign and ship the new marketing site.",
    members: ["you", "sara", "omar"],
    tasks: [
      {
        title: "Design pricing page",
        status: "in_progress",
        priority: "high",
        assignee: "you",
        due: 2,
        description: "Three plans, monthly and yearly. Finished when Sara has signed off the copy.",
        comments: [
          ["sara", "Can we show yearly prices by default?"],
          ["omar", "Yes, but keep the switch visible. People looked for it last time."],
        ],
      },
      { title: "Move the blog to the new CMS", status: "in_progress", priority: "medium", assignee: "omar", due: 5 },
      {
        title: "Fix the contact form on Safari",
        status: "todo",
        priority: "high",
        assignee: "you",
        due: -1,
        comments: [["omar", "It fails when the phone field is empty."]],
      },
      { title: "Set up analytics", status: "todo", priority: "medium", due: 7 },
      { title: "Compress hero images", status: "todo", priority: "low", assignee: "sara" },
      { title: "Write homepage copy", status: "done", priority: "high", assignee: "sara" },
      { title: "Choose the typeface", status: "done", priority: "medium", assignee: "you" },
      { title: "Buy the new domain", status: "done", priority: "low", assignee: "omar" },
    ],
  },
];

async function getTeammates(): Promise<Record<keyof typeof TEAMMATES, Types.ObjectId>> {
  const entries = await Promise.all(
    Object.entries(TEAMMATES).map(async ([key, name]) => {
      const user = await UserModel.findOneAndUpdate(
        { email: key + SAMPLE_DOMAIN },
        { $setOnInsert: { name, passwordHash: NO_PASSWORD } },
        { upsert: true, new: true },
      );
      return [key, user._id];
    }),
  );
  return Object.fromEntries(entries);
}

/** Gives a user their own copy of the sample projects. */
export async function createSampleProjects(owner: Types.ObjectId): Promise<void> {
  const people: Record<Person, Types.ObjectId> = { ...(await getTeammates()), you: owner };
  const now = Date.now();

  for (const sample of SAMPLE_PROJECTS) {
    const project = await ProjectModel.create({
      name: sample.name,
      description: sample.description,
      owner,
      members: sample.members.map((m) => people[m]),
    });
    const tasks = await TaskModel.insertMany(
      sample.tasks.map((t, i) => ({
        project: project._id,
        title: t.title,
        description: t.description ?? "",
        status: t.status,
        priority: t.priority,
        assignee: t.assignee ? people[t.assignee] : null,
        dueDate: t.due === undefined ? null : new Date(now + t.due * DAY),
        createdBy: owner,
        commentCount: t.comments?.length ?? 0,
        createdAt: new Date(now - 2 * DAY - i * HOUR),
      })),
    );
    await CommentModel.insertMany(
      sample.tasks.flatMap((t, i) =>
        (t.comments ?? []).map(([author, body], j) => ({
          task: tasks[i]._id,
          author: people[author],
          body,
          createdAt: new Date(now - (5 - j) * HOUR),
        })),
      ),
    );
  }
}

export async function createDemoUser(): Promise<UserDoc> {
  const user = await UserModel.create({
    name: "Demo Visitor",
    email: `demo-${crypto.randomBytes(8).toString("hex")}${SAMPLE_DOMAIN}`,
    passwordHash: NO_PASSWORD,
    demoExpiresAt: new Date(Date.now() + DEMO_LIFETIME),
  });
  await createSampleProjects(user._id);
  return user;
}

/** Deletes expired demo accounts and everything they made. A few at a time, so no request waits long. */
export async function deleteExpiredDemos(limit = 10): Promise<void> {
  const expired = await UserModel.find({ demoExpiresAt: { $lt: new Date() } })
    .limit(limit)
    .distinct("_id");
  if (!expired.length) return;
  await deleteProjects(await ProjectModel.find({ owner: { $in: expired } }).distinct("_id"));
  await RefreshTokenModel.deleteMany({ user: { $in: expired } });
  // Users go last: if anything above fails, the next run finds them again.
  await UserModel.deleteMany({ _id: { $in: expired } });
}
