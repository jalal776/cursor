"use client";

import { LoaderCircleIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  formatIranMobileInput,
  IRAN_MOBILE_EXAMPLE,
  IRAN_MOBILE_INPUT_MAX,
  normalizeIranMobile,
  toEnglishDigits,
} from "@/lib/iran-mobile";
import { signIn } from "@/lib/account-store";
import { ensureImageSession } from "@/lib/image-upload-client";
import { DEMO_OTP, OTP_LENGTH, requestLoginCode, verifyLoginCode } from "@/lib/login-otp";

const RESEND_SECONDS = 60;

type Step = "phone" | "code";

type LoginFormProps = {
  initialStep?: Step;
  initialPhone?: string;
};

/** Two-step mobile login: phone, then a one-time code. */
export function LoginForm({
  initialStep = "phone",
  initialPhone = "",
}: LoginFormProps) {
  const router = useRouter();
  const [step, setStep] = useState<Step>(initialStep);
  const [phone, setPhone] = useState(() => formatIranMobileInput(initialPhone));
  const [code, setCode] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [codeError, setCodeError] = useState("");
  const [pending, setPending] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(initialStep === "code" ? RESEND_SECONDS : 0);

  useEffect(() => {
    if (!pending) {
      return;
    }
    const onLeave = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, [pending]);

  useEffect(() => {
    if (step !== "code" || secondsLeft <= 0) {
      return;
    }
    const timer = window.setTimeout(() => {
      setSecondsLeft((current) => current - 1);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [step, secondsLeft]);

  async function onPhoneSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) {
      return;
    }

    const mobile = normalizeIranMobile(phone);
    if (!mobile) {
      setPhoneError(
        phone.trim()
          ? `شماره موبایل معتبر نیست. مثال: ${IRAN_MOBILE_EXAMPLE}`
          : "شماره موبایل را وارد کنید.",
      );
      return;
    }

    setPhone(formatIranMobileInput(mobile));
    setPhoneError("");
    setPending(true);
    try {
      await requestLoginCode(mobile);
      setCode("");
      setCodeError("");
      setSecondsLeft(RESEND_SECONDS);
      setStep("code");
    } catch (error) {
      setPhoneError(error instanceof Error ? error.message : "ارسال کد انجام نشد. دوباره تلاش کنید.");
    } finally {
      setPending(false);
    }
  }

  async function onCodeSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) {
      return;
    }

    const digits = toEnglishDigits(code).replace(/\D/g, "");
    if (digits.length !== OTP_LENGTH) {
      setCodeError("کد پنج‌رقمی را کامل وارد کنید.");
      return;
    }

    setCode(digits);
    setCodeError("");
    setPending(true);
    try {
      await verifyLoginCode(digits);
      const mobile = normalizeIranMobile(phone);
      if (!mobile) {
        throw new Error("شماره موبایل معتبر نیست.");
      }
      signIn(mobile);
      await ensureImageSession(mobile);
      router.push("/account");
    } catch (error) {
      setCodeError(error instanceof Error ? error.message : "ورود انجام نشد. دوباره تلاش کنید.");
      setPending(false);
    }
  }

  async function onResend() {
    if (pending || secondsLeft > 0) {
      return;
    }
    setPending(true);
    setCodeError("");
    try {
      await requestLoginCode(phone);
      setSecondsLeft(RESEND_SECONDS);
    } catch (error) {
      setCodeError(error instanceof Error ? error.message : "ارسال دوباره انجام نشد.");
    } finally {
      setPending(false);
    }
  }

  if (step === "code") {
    return (
      <Card>
        <CardHeader>
          <CardTitle>
            <h1 className="text-xl font-medium">کد یک‌بارمصرف</h1>
          </CardTitle>
          <CardDescription>
            کد پنج‌رقمی پیامک‌شده به <span dir="ltr">{phone}</span> را وارد کنید.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="flex flex-col gap-5" onSubmit={onCodeSubmit} noValidate>
            <Field data-invalid={codeError ? true : undefined}>
              <FieldLabel htmlFor="otp">کد یک‌بارمصرف</FieldLabel>
              <Input
                id="otp"
                name="one-time-code"
                dir="ltr"
                inputMode="numeric"
                autoComplete="one-time-code"
                enterKeyHint="done"
                maxLength={OTP_LENGTH}
                value={code}
                aria-invalid={Boolean(codeError)}
                className="h-12 text-center text-base tracking-[0.4em] md:text-base"
                onChange={(event) => {
                  setCode(toEnglishDigits(event.target.value).replace(/\D/g, "").slice(0, OTP_LENGTH));
                  setCodeError("");
                }}
              />
              <FieldDescription>برای این نسخه، کد {DEMO_OTP} را وارد کنید.</FieldDescription>
              <FieldError>{codeError}</FieldError>
            </Field>
            <Button type="submit" size="lg" className="h-11 w-full text-base" disabled={pending}>
              {pending ? <LoaderCircleIcon className="animate-spin" aria-hidden /> : null}
              {pending ? "در حال ورود" : "ورود"}
            </Button>
            <div className="flex flex-col gap-2">
              <Button
                type="button"
                variant="outline"
                size="lg"
                className="h-11 w-full text-base"
                disabled={pending || secondsLeft > 0}
                onClick={onResend}
              >
                {secondsLeft > 0
                  ? `ارسال دوباره تا ${secondsLeft.toLocaleString("fa-IR")} ثانیه`
                  : "ارسال دوباره"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="lg"
                className="h-11 w-full text-base"
                disabled={pending}
                onClick={() => setStep("phone")}
              >
                ویرایش شماره
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h1 className="text-xl font-medium">ورود</h1>
        </CardTitle>
        <CardDescription>شماره موبایل خود را وارد کنید تا کد یک‌بارمصرف برایتان ارسال شود.</CardDescription>
      </CardHeader>
      <CardContent>
        <form className="flex flex-col gap-5" onSubmit={onPhoneSubmit} noValidate>
          <Field data-invalid={phoneError ? true : undefined}>
            <FieldLabel htmlFor="mobile">شماره موبایل</FieldLabel>
            <Input
              id="mobile"
              name="tel"
              type="tel"
              dir="ltr"
              inputMode="tel"
              autoComplete="tel"
              autoFocus
              enterKeyHint="send"
              placeholder={IRAN_MOBILE_EXAMPLE}
              value={phone}
              maxLength={IRAN_MOBILE_INPUT_MAX}
              aria-invalid={Boolean(phoneError)}
              className="h-12 text-base [unicode-bidi:bidi-override] md:text-base"
              onBeforeInput={(event) => {
                const data = event.data ?? "";
                if (data && /\D/.test(toEnglishDigits(data))) {
                  event.preventDefault();
                }
              }}
              onChange={(event) => {
                setPhone(formatIranMobileInput(event.target.value));
                setPhoneError("");
              }}
            />
            <FieldDescription>
              <span>مثال:</span>{" "}
              <span dir="ltr" className="[unicode-bidi:bidi-override]">
                {IRAN_MOBILE_EXAMPLE}
              </span>
            </FieldDescription>
            <FieldError>{phoneError}</FieldError>
          </Field>
          <Button type="submit" size="lg" className="h-11 w-full text-base" disabled={pending}>
            {pending ? <LoaderCircleIcon className="animate-spin" aria-hidden /> : null}
            {pending ? "در حال ارسال" : "دریافت کد"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
