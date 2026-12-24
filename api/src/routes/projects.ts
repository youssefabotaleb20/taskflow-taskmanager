import { Router } from "express";
import { z } from "zod";
import { ProjectModel } from "../models/project.js";
import { TaskModel } from "../models/task.js";
import { UserModel } from "../models/user.js";
import { getProjectForMember, getProjectForOwner } from "../services/access.js";
import { SAMPLE_DOMAIN } from "../services/demo.js";
import { countTasks, deleteProjects } from "../services/projects.js";
import { HttpError } from "../utils/httpError.js";
import { parse, parseId } from "../utils/validate.js";
import { pageMeta, paginationSchema } from "../utils/pagination.js";

const router = Router();

const MEMBER_FIELDS = "name email";

const createSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(2000).optional(),
});
const updateSchema = createSchema.partial().refine((v) => Object.keys(v).length > 0, "Nothing to update");
const addMemberSchema = z.object({ email: z.string().trim().toLowerCase().email() });

router.get("/", async (req, res) => {
  const { page, limit } = parse(paginationSchema, req.query);
  const filter = { members: req.userId };
  const [data, total] = await Promise.all([
    ProjectModel.find(filter)
      .sort({ updatedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate("owner", MEMBER_FIELDS),
    ProjectModel.countDocuments(filter),
  ]);
  const counts = await countTasks(data.map((p) => p._id));
  res.json({
    data: data.map((p) => ({ ...p.toJSON(), taskCounts: counts.get(p.id) })),
    ...pageMeta(page, limit, total),
  });
});

router.post("/", async (req, res) => {
  const body = parse(createSchema, req.body);
  const project = await ProjectModel.create({ ...body, owner: req.userId, members: [req.userId] });
  await project.populate([{ path: "owner", select: MEMBER_FIELDS }, { path: "members", select: MEMBER_FIELDS }]);
  res.status(201).json({ project });
});

router.get("/:projectId", async (req, res) => {
  const project = await getProjectForMember(req.params.projectId, req.userId!);
  await project.populate([{ path: "owner", select: MEMBER_FIELDS }, { path: "members", select: MEMBER_FIELDS }]);
  const taskCounts = (await countTasks([project._id])).get(project.id);
  res.json({ project, taskCounts });
});

router.patch("/:projectId", async (req, res) => {
  const project = await getProjectForOwner(req.params.projectId, req.userId!);
  project.set(parse(updateSchema, req.body));
  await project.save();
  res.json({ project });
});

router.delete("/:projectId", async (req, res) => {
  const project = await getProjectForOwner(req.params.projectId, req.userId!);
  await deleteProjects([project._id]);
  res.status(204).end();
});

router.post("/:projectId/members", async (req, res) => {
  const project = await getProjectForOwner(req.params.projectId, req.userId!);
  const { email } = parse(addMemberSchema, req.body);
  const isSample = email.endsWith(SAMPLE_DOMAIN);
  if (!isSample && (await UserModel.exists({ _id: req.userId, demoExpiresAt: { $exists: true } }))) {
    throw HttpError.forbidden(`Demo accounts can't add real people. Try lina${SAMPLE_DOMAIN}`);
  }
  const user = await UserModel.findOne({ email });
  if (!user) throw HttpError.notFound("User with that email");
  if (project.members.some((m) => m.toString() === user.id)) throw HttpError.conflict("Already a member");
  project.members.push(user._id);
  await project.save();
  await project.populate([{ path: "owner", select: MEMBER_FIELDS }, { path: "members", select: MEMBER_FIELDS }]);
  res.status(201).json({ project });
});

router.delete("/:projectId/members/:userId", async (req, res) => {
  const project = await getProjectForMember(req.params.projectId, req.userId!);
  const targetId = parseId(req.params.userId, "Member");
  const isOwner = project.owner.toString() === req.userId;
  // Owners can remove anyone else; members can only remove themselves (leave the project).
  if (!isOwner && targetId !== req.userId) throw HttpError.forbidden("Only the project owner can remove members");
  if (targetId === project.owner.toString()) throw HttpError.badRequest("The owner can't be removed from the project");
  if (!project.members.some((m) => m.toString() === targetId)) throw HttpError.notFound("Member");
  project.members = project.members.filter((m) => m.toString() !== targetId);
  await project.save();
  // Unassign their open tasks in this project.
  await TaskModel.updateMany({ project: project._id, assignee: targetId }, { assignee: null });
  res.status(204).end();
});

export default router;
