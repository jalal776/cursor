import type { Metadata } from "next";

import { LoginForm } from "@/components/features/login/login-form";

export const metadata: Metadata = {
  title: "ورود با شماره موبایل",
  description: "با شماره موبایل، کد یک‌بارمصرف یا رمز عبور وارد شوید.",
  robots: { index: false, follow: true },
  openGraph: {
    title: "ورود با شماره موبایل",
    description: "با شماره موبایل، کد یک‌بارمصرف یا رمز عبور وارد شوید.",
    locale: "fa_IR",
    type: "website",
  },
};

export default function LoginPage() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-4 py-8">
      <LoginForm />
    </main>
  );
}
