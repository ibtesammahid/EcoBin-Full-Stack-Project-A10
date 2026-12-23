import { MongoClient } from "mongodb";
import "dotenv/config";
import process from "node:process";

const client = new MongoClient(process.env.MONGODB_URI);

async function copyDatabase() {
  try {
    await client.connect();

    const source = client.db("ecobin_dev");
    const target = client.db("ecobin_prod");

    const collections = await source
      .listCollections({ type: "collection" })
      .toArray();

    for (const { name } of collections) {
      if (name.startsWith("system.")) continue;

      await source.collection(name).aggregate([
        {
          $merge: {
            into: {
              db: target.databaseName,
              coll: name,
            },
            on: "_id",
            whenMatched: "keepExisting",
            whenNotMatched: "insert",
          },
        },
      ]).toArray();

      console.log(`✅ Copied: ${name}`);
    }

    console.log("🎉 Database copy completed!");
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  } finally {
    await client.close();
  }
}

copyDatabase();