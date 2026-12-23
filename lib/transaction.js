import mongoose from 'mongoose';

/**
 * Saves several changes together: either all of them happen, or none.
 * When two requests collide, MongoDB undoes one and runs its `changes` again. So `changes` may only
 * use the database: send messages and call other services after this returns. Pass `session` to every
 * query in it, and run the queries one after another.
 */
export const transaction = changes => mongoose.connection.transaction(changes, {
  readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' },
});
