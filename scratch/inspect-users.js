require('dotenv').config();
const { connectDB } = require('../lib/db');
const { User } = require('../lib/models');

async function run() {
  await connectDB();
  const users = await User.find({});
  console.log('All Users in DB:');
  users.forEach(u => {
    console.log(`- Name: ${u.name}, Email: ${u.email}, Plan: ${u.plan}, PlanStatus: ${u.planStatus}, Skills: "${u.skills}"`);
  });
  
  // Seed/update demo student to have elite plan and default skills
  for (const u of users) {
    if (!u.skills || u.skills.trim() === '') {
      u.skills = 'React, Next.js, Node.js, System Design, DSA, TypeScript, Python, MongoDB, SQL';
    }
    u.plan = 'elite';
    u.planStatus = 'active';
    u.isVerified = true;
    // Let's set targetCompanies and other profile details if empty
    if (!u.targetCompanies) {
      u.targetCompanies = 'Google, Stripe, Microsoft, Amazon';
    }
    if (!u.bio) {
      u.bio = 'Experienced software engineer focused on building highly scalable distributed systems.';
    }
    await u.save();
    console.log(`Updated user ${u.name} (${u.email}) with elite plan and skills.`);
  }
  process.exit(0);
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
