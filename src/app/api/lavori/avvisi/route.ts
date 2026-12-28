import { sendNotifications } from "@/features/notifications/send";
import { isJobRequest } from "@/lib/job-request";

export const maxDuration = 60;

export async function POST(request: Request) {
  if (!isJobRequest(request)) return new Response(null, { status: 401 });
  return Response.json(await sendNotifications());
}
