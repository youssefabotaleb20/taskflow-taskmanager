import bcrypt from "bcryptjs";
import { describe, expect, it, vi } from "vitest";
import { UserModel } from "../src/models/user.js";
import { api, signUp } from "./helpers.js";

describe("auth", () => {
  it("registers a user and never returns the password hash", async () => {
    const res = await api()
      .post("/api/v1/auth/register")
      .send({ name: "Youssef", email: "Youssef@Example.com", password: "password123" });

    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ name: "Youssef", email: "youssef@example.com" });
    expect(res.body.user.id).toBeTypeOf("string");
    expect(res.body.user).not.toHaveProperty("passwordHash");
    expect(res.body.user).not.toHaveProperty("_id");
    expect(res.body.accessToken).toBeTypeOf("string");
    expect(res.body.refreshToken).toBeTypeOf("string");
  });

  it("rejects invalid input with field errors", async () => {
    const res = await api().post("/api/v1/auth/register").send({ name: "", email: "nope", password: "short" });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("bad_request");
    expect(Object.keys(res.body.error.details)).toEqual(expect.arrayContaining(["name", "email", "password"]));
  });

  it("rejects a duplicate email", async () => {
    const { email } = await signUp();
    const res = await api().post("/api/v1/auth/register").send({ name: "Again", email, password: "password123" });
    expect(res.status).toBe(409);
  });

  it("answers 409 when the same sign-up arrives twice at once", async () => {
    await UserModel.init(); // the unique index is what decides the race
    const body = { name: "Twice", email: "twice@example.com", password: "password123" };
    // Both requests find no account, as they do when they arrive together.
    const exists = vi.spyOn(UserModel, "exists").mockResolvedValue(null);
    const send = () => api().post("/api/v1/auth/register").send(body);
    const results = await Promise.all([send(), send()]);
    exists.mockRestore();

    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(results.find((r) => r.status === 409)?.body.error.message).toBe("An account with this email already exists");
    expect(await UserModel.countDocuments({ email: body.email })).toBe(1);
  });

  it("logs in with the right password only", async () => {
    const { email } = await signUp();
    const ok = await api().post("/api/v1/auth/login").send({ email, password: "password123" });
    expect(ok.status).toBe(200);
    expect(ok.body.accessToken).toBeTypeOf("string");

    const bad = await api().post("/api/v1/auth/login").send({ email, password: "wrong-password" });
    expect(bad.status).toBe(401);
  });

  it("checks a password of the same cost whether or not the account exists", async () => {
    const { email } = await signUp();
    const compare = vi.spyOn(bcrypt, "compare");
    const login = (address: string) => api().post("/api/v1/auth/login").send({ email: address, password: "wrong-password" });
    const known = await login(email);
    const unknown = await login("nobody@example.com");
    const costs = compare.mock.calls.map(([, hash]) => bcrypt.getRounds(hash));
    compare.mockRestore();

    expect(unknown.status).toBe(401);
    expect(unknown.body).toEqual(known.body);
    expect(costs).toHaveLength(2);
    expect(costs[1]).toBe(costs[0]);
  });

  it("protects /me and returns the user for a valid token", async () => {
    expect((await api().get("/api/v1/auth/me")).status).toBe(401);
    expect((await api().get("/api/v1/auth/me").set("Authorization", "Bearer garbage")).status).toBe(401);

    const { auth, user } = await signUp("Me");
    const res = await api().get("/api/v1/auth/me").set(auth);
    expect(res.status).toBe(200);
    expect(res.body.user.id).toBe(user.id);
  });

  it("rotates refresh tokens: each one works once", async () => {
    const { refreshToken } = await signUp();
    const first = await api().post("/api/v1/auth/refresh").send({ refreshToken });
    expect(first.status).toBe(200);
    expect(first.body.refreshToken).not.toBe(refreshToken);

    const reused = await api().post("/api/v1/auth/refresh").send({ refreshToken });
    expect(reused.status).toBe(401);

    const me = await api().get("/api/v1/auth/me").set("Authorization", `Bearer ${first.body.accessToken}`);
    expect(me.status).toBe(200);
  });

  it("logout revokes the refresh token", async () => {
    const { refreshToken } = await signUp();
    expect((await api().post("/api/v1/auth/logout").send({ refreshToken })).status).toBe(204);
    expect((await api().post("/api/v1/auth/refresh").send({ refreshToken })).status).toBe(401);
  });
});
