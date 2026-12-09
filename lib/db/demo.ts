import "server-only";
import { seedDemo } from "@/db/seed/demo-seed";

/** Rebuild the Northwind demo (weekly job): its check-ins then end in the current week. */
export const reseedDemo = () => seedDemo();
