import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { appSecret } from "./app-secret";

const digest = (text: string) => createHash("sha256").update(text).digest();

/** I lavori a orario li chiama solo il database, con il segreto dell'app. */
export function isJobRequest(request: Request): boolean {
  const given = request.headers.get("authorization") ?? "";
  return timingSafeEqual(digest(given), digest(`Bearer ${appSecret()}`));
}
