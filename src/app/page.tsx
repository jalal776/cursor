import { FoundationPreview } from "@/components/features/foundation-preview/foundation-preview";
import { PaymentReturn } from "@/components/features/wallet/payment-return";
import { AppShell } from "@/components/templates/app-shell";

export default function Home() {
  return (
    <AppShell>
      <div className="flex flex-col gap-4">
        <PaymentReturn />
        <FoundationPreview />
      </div>
    </AppShell>
  );
}
