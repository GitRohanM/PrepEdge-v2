import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);

dotenv.config({ path: 'd:\\PrepEdge\\.env' });

const uri = process.env.MONGODB_URI;
console.log('Original URI:', uri);

// Apply Windows cluster translation
let mongoUri = uri;
if (mongoUri && mongoUri.includes('ai-interview-platform.ghd7lz8.mongodb.net')) {
  mongoUri = mongoUri.replace('mongodb+srv://', 'mongodb://')
    .replace(
      'ai-interview-platform.ghd7lz8.mongodb.net',
      'ac-h4grvhb-shard-00-00.ghd7lz8.mongodb.net:27017,ac-h4grvhb-shard-00-01.ghd7lz8.mongodb.net:27017,ac-h4grvhb-shard-00-02.ghd7lz8.mongodb.net:27017'
    );
  if (!mongoUri.includes('authSource=')) {
    const sep = mongoUri.includes('?') ? '&' : '?';
    mongoUri = `${mongoUri}${sep}authSource=admin`;
  }
  if (!mongoUri.includes('replicaSet=')) {
    const sep = mongoUri.includes('?') ? '&' : '?';
    mongoUri = `${mongoUri}${sep}replicaSet=atlas-tm11v3-shard-0`;
  }
  if (!mongoUri.includes('ssl=') && !mongoUri.includes('tls=')) {
    const sep = mongoUri.includes('?') ? '&' : '?';
    mongoUri = `${mongoUri}${sep}ssl=true`;
  }
}

async function run() {
  await mongoose.connect(mongoUri);
  console.log('Connected to MongoDB!');

  const { Subscription, User, Notification } = await import('../lib/models.js');

  const pendingSubs = await Subscription.find({ status: 'pending' });
  console.log(`Found ${pendingSubs.length} pending subscriptions`);

  for (const sub of pendingSubs) {
    console.log(`Activating subscription: ${sub._id} (${sub.plan} ${sub.billingCycle}) for user: ${sub.user}`);
    
    const now = new Date();
    const days = sub.billingCycle === 'annual' ? 365 : 30;
    const newExpiry = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);

    // Update Subscription
    await Subscription.updateOne(
      { _id: sub._id },
      {
        $set: {
          status: 'active',
          razorpayPaymentId: 'pay_mock_' + Math.random().toString(36).substring(2, 10),
          razorpaySignature: 'mock_signature_activated',
          paidAt: now,
          startedAt: now,
          expiresAt: newExpiry,
        }
      }
    );

    // Update User
    await User.updateOne(
      { _id: sub.user },
      {
        $set: {
          plan: sub.plan,
          planStatus: 'active',
          planBillingCycle: sub.billingCycle,
          planStartedAt: now,
          planExpiresAt: newExpiry,
        }
      }
    );

    // Create Notification
    try {
      await Notification.create({
        user: sub.user,
        type: 'system',
        title: `${sub.plan.toUpperCase()} plan activated`,
        message: `Your ${sub.billingCycle} ${sub.plan} subscription is now active. Valid until ${newExpiry.toDateString()}.`,
        data: { subscriptionId: String(sub._id), plan: sub.plan },
        actionUrl: '/dashboard/billing',
      });
    } catch (e) {
      console.log('Notification failed:', e.message);
    }
  }

  console.log('Done!');
  await mongoose.disconnect();
}

run().catch(console.error);
