import { client } from "../client";
import { seedDemo } from "./demo-seed";

await seedDemo();
client.close();
