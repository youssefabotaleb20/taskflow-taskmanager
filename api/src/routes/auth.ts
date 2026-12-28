import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { rateLimit } from "express-rate-limit";
import { UserModel } from "../models/user.js";
import { requireAuth } from "../middleware/auth.js";
import { issueTokenPair, revokeRefreshToken, rotateRefreshToken } from "../services/tokens.js";
import { createDemoUser, deleteExpiredDemos, SAMPLE_DOMAIN } from "../services/demo.js";
import { HttpError } from "../utils/httpError.js";
import { parse } from "../utils/validate.js";
import { env } from "../config/env.js";

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.isTest ? 1000 : 50,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: { code: "rate_limited", message: "Too many attempts, try again later" } },
});

// Each demo writes a few dozen documents, so it gets a tighter limit than logging in.
const demoLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.isTest ? 1000 : 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: { code: "rate_limited", message: "Too many demos started, try again later" } },
});

const PASSWORD_COST = env.isTest ? 4 : 12;

// Belongs to no account. Login checks it when the email is unknown, so the answer takes
// as long as it does for a real account and doesn't reveal which emails are registered.
const UNKNOWN_USER_HASH = `$2b$${String(PASSWORD_COST).padStart(2, "0")}$${"a".repeat(21)}e${"a".repeat(31)}`;

const registerSchema = z.object({
  name: z.string().trim().min(1).max(80),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});

const refreshSchema = z.object({ refreshToken: z.string().min(1) });

router.post("/register", authLimiter, async (req, res) => {
  const { name, email, password } = parse(registerSchema, req.body);
  if (email.endsWith(SAMPLE_DOMAIN)) throw HttpError.badRequest("That email address is reserved for sample accounts");
  const emailTaken = HttpError.conflict("An account with this email already exists");
  if (await UserModel.exists({ email })) throw emailTaken;
  const passwordHash = await bcrypt.hash(password, PASSWORD_COST);
  const user = await UserModel.create({ name, email, passwordHash }).catch((err) => {
    // Two sign-ups can both pass the check above; the unique index on email stops the second.
    throw err?.code === 11000 ? emailTaken : err;
  });
  res.status(201).json({ user, ...(await issueTokenPair(user.id)) });
});

router.post("/demo", demoLimiter, async (req, res) => {
  const [user] = await Promise.all([
    createDemoUser(),
    // Cleaning up is a side job; if it fails, the visitor still gets their demo.
    deleteExpiredDemos().catch((err) => req.log?.error(err, "Deleting expired demos failed")),
  ]);
  res.status(201).json({ user, ...(await issueTokenPair(user.id)) });
});

router.post("/login", authLimiter, async (req, res) => {
  const { email, password } = parse(loginSchema, req.body);
  const user = await UserModel.findOne({ email }).select("+passwordHash");
  const passwordMatches = await bcrypt.compare(password, user?.passwordHash ?? UNKNOWN_USER_HASH);
  if (!user || !passwordMatches) {
    throw HttpError.unauthorized("Email or password is incorrect");
  }
  res.json({ user, ...(await issueTokenPair(user.id)) });
});

router.post("/refresh", authLimiter, async (req, res) => {
  const { refreshToken } = parse(refreshSchema, req.body);
  res.json(await rotateRefreshToken(refreshToken));
});

router.post("/logout", async (req, res) => {
  const { refreshToken } = parse(refreshSchema, req.body);
  await revokeRefreshToken(refreshToken);
  res.status(204).end();
});

router.get("/me", requireAuth, async (req, res) => {
  const user = await UserModel.findById(req.userId);
  if (!user) throw HttpError.unauthorized();
  res.json({ user });
});

export default router;
