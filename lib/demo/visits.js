import { DEMO } from './mode.js';

/** Everything of a visitor is removed one day after they arrived. */
export const VISIT_MS = 86400000;

/** What a visitor can own, and the field that says whose it is. */
export const OWNER = { User: '_id', Session: 'user', Resume: 'user', CoachMemory: 'user', Notification: 'user', Subscription: 'user', Booking: 'student', JobApplication: 'student' };

/** What goes when an account is deleted. Payments stay, because they are records of money. */
export const GOES_WITH_ACCOUNT = Object.entries(OWNER).filter(([name]) => !['User', 'Subscription', 'Booking'].includes(name));

export const visitEnded = user => Boolean(user.demoExpiresAt) && user.demoExpiresAt <= new Date();

/**
 * A Mongoose plugin for the models above. On the demo site, each row of a visitor carries the moment the visit
 * ends, and MongoDB removes it then by itself. So a row that is saved late still goes, even without its owner.
 * The made-up people have no such moment. On the main site nothing has, and the index doesn't exist.
 */
export function endsWithVisit(schema) {
  schema.add({ demoExpiresAt: Date });
  if (!DEMO) return;
  schema.index({ demoExpiresAt: 1 }, { expireAfterSeconds: 0 });
  schema.pre('save', async function endWithOwner() {
    const owner = OWNER[this.constructor.modelName];
    if (!this.isNew || owner === '_id') return;
    const user = await this.constructor.db.model('User').findById(this[owner]).select('demoExpiresAt').lean();
    if (!user || visitEnded(user)) throw new Error('This demo visit has ended');
    this.demoExpiresAt = user.demoExpiresAt;
  });
}
