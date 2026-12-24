/** Creates a local demo account with sample data: `npm run seed -w api`. */
import bcrypt from "bcryptjs";
import { env } from "./config/env.js";
import { connectDb, disconnectDb } from "./db.js";
import { UserModel } from "./models/user.js";
import { ProjectModel } from "./models/project.js";
import { createSampleProjects } from "./services/demo.js";
import { deleteProjects } from "./services/projects.js";

const DEMO_EMAIL = "demo@taskflow.dev";
const DEMO_PASSWORD = "taskflow-demo";

async function main() {
  await connectDb(env.MONGODB_URI);
  const demo =
    (await UserModel.findOne({ email: DEMO_EMAIL })) ??
    (await UserModel.create({
      name: "Demo User",
      email: DEMO_EMAIL,
      passwordHash: await bcrypt.hash(DEMO_PASSWORD, 12),
    }));
  await deleteProjects(await ProjectModel.find({ owner: demo._id }).distinct("_id"));
  await createSampleProjects(demo._id);

  console.log(`Seeded. Log in with ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
  await disconnectDb();
}

main().catch(async (err) => {
  console.error(err);
  await disconnectDb();
  process.exit(1);
});
