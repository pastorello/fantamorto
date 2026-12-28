import { Screen } from "@/components/screen";
import { it } from "@/messages/it";

export default function Loading() {
  return (
    <Screen>
      <p role="status" className="tenue">
        {it.common.loading}
      </p>
    </Screen>
  );
}
