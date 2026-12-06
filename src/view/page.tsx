import { Suspense } from "react";
import { Hero } from "@/components/sections/Hero";
import { HomeFeatures } from "@/components/sections/HomeFeatures";
import { FeaturedEvents } from "@/components/sections/FeaturedEvents";
import { HowItWorks } from "@/components/sections/HowItWorks";
import { SmoothScroll } from "@/components/animation/SmoothScroll";
import type { HomeCampaign } from "@/lib/api/homeCampaigns";

interface HomePageProps {
  campaigns: Promise<HomeCampaign[] | null>;
}

async function HomeHero({ campaigns }: HomePageProps) {
  return <Hero campaigns={(await campaigns) ?? []} />;
}

async function HomeFeaturedEvents({ campaigns }: HomePageProps) {
  const events = await campaigns;
  return <FeaturedEvents campaigns={events ?? []} hasError={events === null} />;
}

export default function HomePage({ campaigns }: HomePageProps) {
  return (
    <div className="overflow-x-clip relative">
      <SmoothScroll />
      <Suspense fallback={<Hero isPlaceholder />}>
        <HomeHero campaigns={campaigns} />
      </Suspense>
      <HomeFeatures />
      <Suspense fallback={<FeaturedEvents campaigns={[]} isLoading />}>
        <HomeFeaturedEvents campaigns={campaigns} />
      </Suspense>
      <HowItWorks />
    </div>
  );
}
