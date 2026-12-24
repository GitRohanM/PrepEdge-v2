import * as models from '../models.js';

/** Made-up rows under the same rules as real ones: checked and filled in by the models, but with their own dates. */
export async function records(name, rows) {
  return Promise.all(rows.map(async row => {
    const record = new models[name](row);
    record.computeSummary?.();
    await record.validate();
    return record.toObject({ depopulate: true });
  }));
}
