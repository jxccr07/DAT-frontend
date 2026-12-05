// Runs before `next build`: gives every build its own deployment id.
// next.config reads it, so pages from an older build reload themselves
// instead of calling server functions that the new build no longer has.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";

const id = `${Date.now().toString(36)}-${randomBytes(4).toString("hex")}`;
writeFileSync(".deployment-id", id + "\n");
console.log(`deployment-id: ${id}`);
