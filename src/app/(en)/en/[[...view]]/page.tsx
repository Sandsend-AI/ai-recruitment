import { RecruitApp } from "@/components/RecruitApp";
import { viewParams } from "@/lib/views";

// One app behind every address; it reads the address to decide what to show.
export const dynamicParams = false;
export const generateStaticParams = viewParams;

export default function Page() {
  return <RecruitApp />;
}
