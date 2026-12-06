import { connection } from "next/server";
import { getHomeCampaigns } from "@/lib/api/homeCampaigns";
import HomePage from "@/view/page";

export default async function Page() {
  await connection();
  return <HomePage campaigns={getHomeCampaigns()} />;
}
