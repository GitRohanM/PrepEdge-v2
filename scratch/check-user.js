import { connectDB } from '../lib/db.js';
import { User } from '../lib/models.js';
import dotenv from 'dotenv';
dotenv.config();

async function run() {
  await connectDB();
  const users = await User.find({}).lean();
  console.log("ALL USERS:", users.map(u => ({ id: u._id, email: u.email, name: u.name, plan: u.plan, planStatus: u.planStatus, expiresAt: u.planExpiresAt })));
  process.exit(0);
}
run();
