const { MongoBinary } = require('mongodb-memory-server-core');

const MONGO_VERSION = '7.0.24';

/**
 * Jest runs this once before any test. Test files run side by side, and on a new computer
 * two of them downloading MongoDB together can remove each other's file.
 */
module.exports = async function downloadMongo() {
  try {
    await MongoBinary.getPath({ version: MONGO_VERSION });
  } catch (err) {
    // Only the database tests need it, and they report the problem themselves.
    console.warn('MongoDB could not be downloaded for the database tests: ' + err.message);
  }
};
module.exports.MONGO_VERSION = MONGO_VERSION;
