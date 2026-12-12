require('dotenv').config();
const { connectDB } = require('../lib/db');
const { User, TimeSlot } = require('../lib/models');

async function run() {
  await connectDB();
  
  // Find the interviewers
  const interviewers = await User.find({ accountType: 'interviewer' });
  if (interviewers.length === 0) {
    console.log('No interviewers found in database. Seeding interviewers first...');
    return;
  }
  
  const today = new Date();
  
  for (const iv of interviewers) {
    console.log(`Seeding slots for interviewer: ${iv.name} (${iv._id})`);
    
    // Create 3 slots for today, tomorrow, and day after tomorrow
    const days = [0, 1, 2, 3];
    const times = [
      { start: '10:00', end: '11:00' },
      { start: '14:00', end: '15:00' },
      { start: '17:00', end: '18:00' }
    ];
    
    for (const d of days) {
      const dateObj = new Date(today);
      dateObj.setDate(today.getDate() + d);
      const dateStr = dateObj.toISOString().split('T')[0];
      
      for (const t of times) {
        // Check if slot already exists
        const exists = await TimeSlot.findOne({
          interviewer: iv._id,
          date: dateStr,
          startTime: t.start
        });
        
        if (!exists) {
          await TimeSlot.create({
            interviewer: iv._id,
            date: dateStr,
            startTime: t.start,
            endTime: t.end,
            isBooked: false
          });
          console.log(`- Created slot on ${dateStr} from ${t.start} to ${t.end}`);
        } else {
          console.log(`- Slot on ${dateStr} at ${t.start} already exists`);
        }
      }
    }
  }
  
  console.log('Seeding complete!');
  process.exit(0);
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
