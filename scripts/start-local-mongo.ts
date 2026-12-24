import { MongoMemoryReplSet } from "mongodb-memory-server";

async function main() {
  const mongo = await MongoMemoryReplSet.create({
    replSet: { count: 1, dbName: "samrudhi_ksk", storageEngine: "wiredTiger" },
    instanceOpts: [{}],
  });

  console.log(`MONGODB_URI=${mongo.getUri("samrudhi_ksk")}`);

  process.on("SIGINT", async () => {
    await mongo.stop();
    process.exit(0);
  });

  process.on("SIGTERM", async () => {
    await mongo.stop();
    process.exit(0);
  });

  await new Promise(() => {});
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
