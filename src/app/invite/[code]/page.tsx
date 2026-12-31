import type { Metadata } from "next";
import { Suspense } from "react";

import { InviteLanding } from "@/components/features/invite/invite-landing";

type InvitePageProps = {
  params: Promise<{ code: string }>;
};

export const metadata: Metadata = {
  title: "دعوت از دوستان",
  description: "با لینک دعوت وارد شوید و کد را هنگام تأیید پیامک بفرستید.",
  robots: { index: false, follow: true },
  openGraph: {
    title: "دعوت از دوستان",
    description: "با لینک دعوت وارد شوید و کد را هنگام تأیید پیامک بفرستید.",
    locale: "fa_IR",
    type: "website",
  },
};

export default function InvitePage({ params }: InvitePageProps) {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-4 px-4 py-8">
      <h1 className="text-xl font-medium">دعوت از دوستان</h1>
      <Suspense fallback={<p className="text-sm text-muted-foreground">در حال خواندن کد دعوت...</p>}>
        <InviteLanding params={params} />
      </Suspense>
    </main>
  );
}
