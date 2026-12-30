/*
 * Looks for old records that today's rules no longer allow. It only reads, unless you add --fix.
 *   node --env-file=.env.local scripts/check-data.mjs
 */
import mongoose from 'mongoose';

if (!process.env.MONGODB_URI) {
  console.error('Set MONGODB_URI first, for example with --env-file=.env.local');
  process.exit(1);
}
// Loading the models would otherwise create missing collections and indexes.
mongoose.set({ autoIndex: false, autoCreate: false });
const { eraseForgottenApplications, eraseResumeText, eraseRowsWithoutAccount, forgottenApplications, overlappingTimes, resumesWithText, rowsWithoutAccount } = await import('../lib/site/data-check.js');
await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
console.log('Database: ' + mongoose.connection.name);

// Prints ids only, so that nobody's details end up in a log.
const show = (label, ids) => console.log(`${label}: ${ids.length}${ids.length ? '\n  ' + ids.slice(0, 10).join('\n  ') : ''}`);
const pairs = await overlappingTimes();
show('Times that overlap another time of the same expert', pairs.map(pair => pair.map(slot => `${slot._id}${slot.isBooked ? ' (booked)' : ''}`).join(' and ')));
const forgotten = await forgottenApplications();
show('Applications that still hold details for a job that is gone', forgotten.map(row => String(row._id)));
const resumes = await resumesWithText();
console.log('Resume results that still hold the text of the resume: ' + resumes);
const ownerless = await rowsWithoutAccount();
show('Rows of accounts that no longer exist', ownerless.map(({ name, _id }) => `${name} ${_id}`));

if (process.argv.includes('--fix')) {
  console.log('Erased the details of ' + await eraseForgottenApplications() + ' applications.');
  console.log('Erased the text of ' + await eraseResumeText() + ' resumes. Their scores and advice are still there.');
  console.log('Deleted ' + await eraseRowsWithoutAccount() + ' rows of accounts that no longer exist.');
} else if (forgotten.length || resumes || ownerless.length) console.log('Add --fix to erase those details for good. Overlapping times need a person to decide.');
await mongoose.disconnect();
