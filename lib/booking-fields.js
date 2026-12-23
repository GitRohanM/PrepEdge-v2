// What each side of a booking may see. Payment references stay on the server.
const both = 'date startTime amount discount currency status service slot studentNotes meetingLink interviewerNotes cancelReason rating createdAt updatedAt';

export const bookingFields = { student: both + ' interviewer', interviewer: both + ' student' };

/** The expert gets a name and an email to reach the student, and no phone number. */
export const bookingPeople = { student: 'name email', interviewer: 'name currentCompany expertise' };
