import mongoose from 'mongoose';

/**
 * Copies the records of the JSON files into an empty or half-filled MongoDB collection.
 * Without this, the first change after connecting MongoDB created a collection with one incomplete
 * record, and the app then showed only that record (and locked the user out).
 * Values that are already in MongoDB are never overwritten.
 */
export async function seedCollection(Model, key, rows) {
  if (mongoose.connection.readyState !== 1) return 0;
  let added = 0;
  for (const row of rows) {
    if (!row?.[key]) continue;
    try {
      const existing = await Model.collection.findOne({ [key]: row[key] });
      const missing = Object.fromEntries(Object.entries(row).filter(([name, value]) => value !== undefined && name !== '_id' && existing?.[name] === undefined));
      if (!existing) {
        await Model.collection.insertOne({ ...missing });
        added += 1;
      } else if (Object.keys(missing).length) {
        await Model.collection.updateOne({ _id: existing._id }, { $set: missing });
      }
    } catch (error) {
      console.error(`[MongoDB] ${Model.modelName} ${row[key]} was not copied: ${error.message}`);
    }
  }
  return added;
}
