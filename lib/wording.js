// Some names are saved with British spelling. Everything people read is American.
const shown = { Behavioural: 'Behavioral' };

/** How a saved topic or category is written on the screen. */
export const topicName = topic => shown[topic] || topic;
