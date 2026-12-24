import { describe, expect, it } from "vitest";
import { CommentModel } from "../src/models/comment.js";
import { ProjectModel } from "../src/models/project.js";
import { RefreshTokenModel } from "../src/models/refreshToken.js";
import { TaskModel } from "../src/models/task.js";
import { UserModel } from "../src/models/user.js";
import { api, createProject, createTask, signUp } from "./helpers.js";

async function startDemo() {
  const res = await api().post("/api/v1/auth/demo");
  expect(res.status).toBe(201);
  return { user: res.body.user, auth: { Authorization: `Bearer ${res.body.accessToken}` } };
}

describe("demo accounts", () => {
  it("signs the visitor in with sample projects and their task counts", async () => {
    const demo = await startDemo();
    expect(new Date(demo.user.demoExpiresAt).getTime()).toBeGreaterThan(Date.now());
    expect(demo.user.passwordHash).toBeUndefined();

    const list = await api().get("/api/v1/projects").set(demo.auth);
    expect(list.body.data.map((p: { name: string }) => p.name)).toEqual(["Website relaunch", "Office move"]);
    expect(list.body.data[0].taskCounts).toEqual({ todo: 3, in_progress: 2, done: 3 });
  });

  it("gives every visitor their own copy", async () => {
    const [first, second] = [await startDemo(), await startDemo()];
    const list = await api().get("/api/v1/projects").set(first.auth);
    expect(list.body.total).toBe(2);
    expect((await api().get(`/api/v1/projects/${list.body.data[0].id}`).set(second.auth)).status).toBe(404);
  });

  it("can add a sample teammate but not a real person", async () => {
    const real = await signUp("Real Person");
    const demo = await startDemo();
    const project = await createProject(demo.auth);
    const invite = (email: string) =>
      api().post(`/api/v1/projects/${project.id}/members`).set(demo.auth).send({ email });

    expect((await invite(real.email)).status).toBe(403);
    expect((await invite("lina@taskflow.example")).status).toBe(201);
  });

  it("reserves the sample addresses and never lets anyone log in to them", async () => {
    const demo = await startDemo();
    const register = await api()
      .post("/api/v1/auth/register")
      .send({ name: "Eve", email: "eve@taskflow.example", password: "password123" });
    expect(register.status).toBe(400);
    for (const email of [demo.user.email, "sara@taskflow.example"]) {
      expect((await api().post("/api/v1/auth/login").send({ email, password: "!" })).status).toBe(401);
    }
  });

  it("deletes expired demos with everything in them, and nothing else", async () => {
    const real = await signUp("Real Person");
    const kept = await createProject(real.auth, "Keep me");
    await createTask(real.auth, kept.id);
    const old = await startDemo();
    await UserModel.updateOne({ _id: old.user.id }, { demoExpiresAt: new Date(Date.now() - 1000) });

    const fresh = await startDemo();

    expect(await UserModel.exists({ _id: old.user.id })).toBeNull();
    expect(await ProjectModel.countDocuments({ owner: old.user.id })).toBe(0);
    expect(await RefreshTokenModel.countDocuments({ user: old.user.id })).toBe(0);
    expect(await ProjectModel.countDocuments()).toBe(3);
    expect(await TaskModel.countDocuments()).toBe(13);
    expect(await CommentModel.countDocuments()).toBe(3);
    expect((await api().get("/api/v1/auth/me").set(old.auth)).status).toBe(401);
    expect((await api().get("/api/v1/auth/me").set(fresh.auth)).status).toBe(200);
  });
});
