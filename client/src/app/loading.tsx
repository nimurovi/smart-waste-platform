import { Brand } from "@/components/brand";
import { Activity } from "@/components/feedback/activity";

export default function Loading() {
  return (
    <main className="fallback">
      <Brand />
      <Activity label="Loading SmartWaste…" />
    </main>
  );
}
