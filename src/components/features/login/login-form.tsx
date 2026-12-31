"use client";

import { LoaderCircleIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useState, type FormEvent, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { signIn } from "@/lib/account-store";
import {
  confirmPasswordReset,
  dismissPasswordPrompt,
  ensureCsrf,
  loginWithPassword,
  readSession,
  requestPasswordReset,
  retryAfterSeconds,
  sendLoginOtp,
  sendStepUpOtp,
  setPassword as saveAccountPassword,
  verifyLoginOtp,
  verifyPasswordReset,
  verifyStepUp,
  type AuthUser,
  type LoginResult,
} from "@/lib/auth-api";
import { AuthApiError } from "@/lib/api-client";
import { authErrorMessage, formatWaitDuration, isBlockedAccount } from "@/lib/auth-messages";
import { signedInDestination } from "@/lib/payment-receipt";
import { ensureImageSession } from "@/lib/image-upload-client";
import {
  captureReferralCode,
  cleanupReferralCode,
  clearPendingReferralCode,
  readPendingReferralCode,
  readReferralInput,
} from "@/lib/referral-code";
import {
  formatIranMobileInput,
  IRAN_MOBILE_EXAMPLE,
  IRAN_MOBILE_INPUT_MAX,
  normalizeIranMobile,
  toEnglishDigits,
} from "@/lib/iran-mobile";
import { OTP_LENGTH, PASSWORD_MAX, PASSWORD_MIN, RESEND_SECONDS } from "@/lib/login-otp";

type Step =
  | "boot"
  | "blocked"
  | "phone"
  | "method"
  | "otp"
  | "password"
  | "forgot"
  | "forgot-code"
  | "forgot-password";

type LoginFormProps = {
  initialStep?: Step;
  initialPhone?: string;
  initialReferral?: string;
  skipRestore?: boolean;
};

/** Phone, OTP, password, and forgot-password against the auth API. */
export function LoginForm({
  initialStep = "phone",
  initialPhone = "",
  initialReferral = "",
  skipRestore = false,
}: LoginFormProps) {
  const router = useRouter();
  const [step, setStep] = useState<Step>(skipRestore ? initialStep : "boot");
  const [phone, setPhone] = useState(() => formatIranMobileInput(initialPhone));
  const [code, setCode] = useState("");
  const [referral, setReferral] = useState(() => cleanupReferralCode(initialReferral));
  const [referralError, setReferralError] = useState("");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [codeError, setCodeError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [formError, setFormError] = useState("");
  const [blockedMessage, setBlockedMessage] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(initialStep === "otp" || initialStep === "forgot-code" ? RESEND_SECONDS : 0);
  const [waitActive, setWaitActive] = useState(false);
  const [promptOpen, setPromptOpen] = useState(false);
  const [stepUpOpen, setStepUpOpen] = useState(false);
  const [stepUpCode, setStepUpCode] = useState("");

  /** Clear leftover login UI so Activity can show a fresh form after logout. */
  const resetLoginForm = useCallback(() => {
    setPhone(formatIranMobileInput(initialPhone));
    setCode("");
    setReferral(cleanupReferralCode(initialReferral) || readPendingReferralCode());
    setReferralError("");
    setPassword("");
    setNewPassword("");
    setResetToken("");
    setPhoneError("");
    setCodeError("");
    setPasswordError("");
    setFormError("");
    setBlockedMessage("");
    setNotice("");
    setPending(false);
    setSecondsLeft(0);
    setWaitActive(false);
    setPromptOpen(false);
    setStepUpOpen(false);
    setStepUpCode("");
    setStep(skipRestore ? initialStep : "boot");
  }, [initialPhone, initialReferral, initialStep, skipRestore]);

  useLayoutEffect(() => {
    if (skipRestore) {
      return;
    }
    return () => {
      setPending(false);
      setPromptOpen(false);
      setStepUpOpen(false);
    };
  }, [skipRestore]);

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
    if (secondsLeft <= 0) {
      return;
    }
    const timer = window.setTimeout(() => {
      setSecondsLeft((current) => current - 1);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [secondsLeft]);

  useEffect(() => {
    if (initialReferral) {
      captureReferralCode(initialReferral);
    } else if (!skipRestore) {
      const fromQuery = new URLSearchParams(window.location.search).get("ref");
      if (fromQuery) {
        captureReferralCode(fromQuery);
      }
    }
    const pending = cleanupReferralCode(initialReferral) || readPendingReferralCode();
    if (!pending) {
      return;
    }
    const timer = window.setTimeout(() => {
      setReferral(pending);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [initialReferral, skipRestore]);

  useEffect(() => {
    if (skipRestore) {
      return;
    }
    let cancelled = false;
    void restoreSession({
      onSignedIn: () => {
        if (!cancelled) {
          router.replace(signedInDestination());
        }
      },
      onSignedOut: () => {
        if (!cancelled) {
          resetLoginForm();
          setStep(initialStep);
        }
      },
      onBlocked: (message) => {
        if (!cancelled) {
          setBlockedMessage(message);
          setStep("blocked");
        }
      },
      onUnavailable: (message) => {
        if (!cancelled) {
          resetLoginForm();
          setFormError(message);
          setStep(initialStep);
        }
      },
    });
    return () => {
      cancelled = true;
    };
  }, [initialStep, resetLoginForm, router, skipRestore]);

  async function finishLogin(result: LoginResult, mobile: string) {
    signIn(mobile);
    void ensureImageSession(mobile).catch(() => undefined);
    if (result.passwordPrompt.shouldShow) {
      setPromptOpen(true);
      setPending(false);
      return;
    }
    resetLoginForm();
    router.push(signedInDestination());
  }

  async function onPhoneSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) {
      return;
    }
    const mobile = readMobile(phone, setPhoneError);
    if (!mobile) {
      return;
    }
    setPhone(formatIranMobileInput(mobile));
    setFormError("");
    setStep("method");
  }

  async function onSendOtp() {
    if (pending || (waitActive && secondsLeft > 0)) {
      return;
    }
    const mobile = readMobile(phone, setPhoneError);
    if (!mobile) {
      setStep("phone");
      return;
    }
    setPending(true);
    setFormError("");
    try {
      await sendLoginOtp(mobile);
      setCode("");
      setCodeError("");
      setWaitActive(false);
      setSecondsLeft(RESEND_SECONDS);
      setStep("otp");
    } catch (error) {
      handleAuthFailure({ error, setError: setFormError, setBlockedMessage, setStep, includeRetry: false });
      startRetryWait(error, setSecondsLeft, setWaitActive);
    } finally {
      setPending(false);
    }
  }

  async function onOtpSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) {
      return;
    }
    const digits = readOtp(code, setCodeError);
    if (!digits) {
      return;
    }
    const mobile = readMobile(phone, setPhoneError);
    if (!mobile) {
      setStep("phone");
      return;
    }
    const invite = readReferralInput(referral);
    if (invite.error) {
      setReferralError(invite.error);
      return;
    }
    setCode(digits);
    setReferral(invite.code ?? "");
    setReferralError("");
    setPending(true);
    try {
      const result = await verifyLoginOtp(mobile, digits, invite.code);
      clearPendingReferralCode();
      await finishLogin(result, mobile);
    } catch (error) {
      if (error instanceof AuthApiError && error.code === "REFERRAL_CODE_INVALID") {
        setReferralError(authErrorMessage(error));
        setPending(false);
        return;
      }
      handleAuthFailure({ error, setError: setCodeError, setBlockedMessage, setStep });
      setPending(false);
    }
  }

  async function onPasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || (waitActive && secondsLeft > 0)) {
      return;
    }
    const mobile = readMobile(phone, setPhoneError);
    if (!mobile) {
      setStep("phone");
      return;
    }
    if (!password) {
      setPasswordError("رمز عبور را وارد کنید.");
      return;
    }
    setPending(true);
    setPasswordError("");
    try {
      const result = await loginWithPassword(mobile, password);
      await finishLogin(result, mobile);
    } catch (error) {
      handleAuthFailure({ error, setError: setPasswordError, setBlockedMessage, setStep, includeRetry: false });
      startRetryWait(error, setSecondsLeft, setWaitActive);
      setPending(false);
    }
  }

  async function onResend(kind: "otp" | "forgot") {
    if (pending || secondsLeft > 0) {
      return;
    }
    const mobile = readMobile(phone, setPhoneError);
    if (!mobile) {
      setStep("phone");
      return;
    }
    setPending(true);
    setCodeError("");
    try {
      if (kind === "otp") {
        await sendLoginOtp(mobile);
      } else {
        await requestPasswordReset(mobile);
      }
      setWaitActive(false);
      setSecondsLeft(RESEND_SECONDS);
    } catch (error) {
      handleAuthFailure({ error, setError: setCodeError, setBlockedMessage, setStep, includeRetry: false });
      startRetryWait(error, setSecondsLeft, setWaitActive);
    } finally {
      setPending(false);
    }
  }

  async function onForgotSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || (waitActive && secondsLeft > 0)) {
      return;
    }
    const mobile = readMobile(phone, setPhoneError);
    if (!mobile) {
      return;
    }
    setPending(true);
    setFormError("");
    try {
      await requestPasswordReset(mobile);
      setCode("");
      setCodeError("");
      setWaitActive(false);
      setSecondsLeft(RESEND_SECONDS);
      setNotice("اگر حسابی با این شماره باشد، کد بازیابی ارسال می‌شود.");
      setStep("forgot-code");
    } catch (error) {
      handleAuthFailure({ error, setError: setFormError, setBlockedMessage, setStep, includeRetry: false });
      startRetryWait(error, setSecondsLeft, setWaitActive);
    } finally {
      setPending(false);
    }
  }

  async function onForgotCodeSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) {
      return;
    }
    const digits = readOtp(code, setCodeError);
    const mobile = readMobile(phone, setPhoneError);
    if (!digits || !mobile) {
      return;
    }
    setPending(true);
    try {
      const result = await verifyPasswordReset(mobile, digits);
      setResetToken(result.resetToken);
      setNewPassword("");
      setPasswordError("");
      setStep("forgot-password");
    } catch (error) {
      handleAuthFailure({ error, setError: setCodeError, setBlockedMessage, setStep });
    } finally {
      setPending(false);
    }
  }

  async function onForgotPasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) {
      return;
    }
    if (!isPasswordLength(newPassword)) {
      setPasswordError("رمز باید ۸ تا ۱۲۸ نویسه باشد.");
      return;
    }
    setPending(true);
    try {
      await confirmPasswordReset(resetToken, newPassword);
      setResetToken("");
      setPassword("");
      setNewPassword("");
      setNotice("رمز عوض شد. با رمز تازه وارد شوید.");
      setStep("password");
    } catch (error) {
      handleAuthFailure({ error, setError: setPasswordError, setBlockedMessage, setStep });
    } finally {
      setPending(false);
    }
  }

  async function onSetPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) {
      return;
    }
    if (!isPasswordLength(newPassword)) {
      setPasswordError("رمز باید ۸ تا ۱۲۸ نویسه باشد.");
      return;
    }
    setPending(true);
    try {
      await saveAccountPassword(newPassword);
      resetLoginForm();
      router.push(signedInDestination());
    } catch (error) {
      if (isStepUp(error)) {
        setStepUpOpen(true);
        setPending(false);
        return;
      }
      setPasswordError(authErrorMessage(error));
      setPending(false);
    }
  }

  async function onPromptLater() {
    if (pending) {
      return;
    }
    setPending(true);
    try {
      await dismissPasswordPrompt();
    } catch {
      // Closing after a failed snooze still lets the user into the account.
    } finally {
      setPromptOpen(false);
      resetLoginForm();
      router.push(signedInDestination());
    }
  }

  function onPromptSkip() {
    resetLoginForm();
    router.push(signedInDestination());
  }

  async function onStepUpSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) {
      return;
    }
    const digits = readOtp(stepUpCode, setCodeError);
    if (!digits) {
      return;
    }
    setPending(true);
    try {
      await verifyStepUp({ method: "otp", code: digits });
      await saveAccountPassword(newPassword);
      resetLoginForm();
      router.push(signedInDestination());
    } catch (error) {
      setCodeError(authErrorMessage(error));
      setPending(false);
    }
  }

  async function onStepUpSend() {
    if (pending || secondsLeft > 0) {
      return;
    }
    setPending(true);
    try {
      await sendStepUpOtp();
      setSecondsLeft(RESEND_SECONDS);
    } catch (error) {
      setCodeError(authErrorMessage(error));
    } finally {
      setPending(false);
    }
  }

  if (step === "boot") {
    return <p className="text-sm text-muted-foreground">در حال بررسی نشست...</p>;
  }

  if (step === "blocked") {
    return (
      <AuthCard title="ورود ممکن نیست" description={blockedMessage || "این حساب اجازهٔ ورود ندارد."}>
        <p className="text-sm text-muted-foreground">برای رفع مسدودی با پشتیبانی تماس بگیرید.</p>
      </AuthCard>
    );
  }

  return (
    <>
      {formError && step !== "otp" && step !== "forgot-code" && (!waitActive || secondsLeft > 0) ? (
        <p className="mb-4 text-sm text-destructive" role="alert">
          {waitErrorText(formError, waitActive, secondsLeft)}
        </p>
      ) : null}
      {notice ? (
        <p className="mb-4 text-sm text-muted-foreground" role="status">
          {notice}
        </p>
      ) : null}

      {step === "phone" ? (
        <AuthCard title="ورود" description="شماره موبایل خود را وارد کنید.">
          <form className="flex flex-col gap-5" onSubmit={onPhoneSubmit} noValidate>
            <PhoneField phone={phone} error={phoneError} onChange={setPhone} onClearError={() => setPhoneError("")} />
            <SubmitButton pending={pending} idle="ادامه" busy="در حال بررسی" />
          </form>
        </AuthCard>
      ) : null}

      {step === "method" ? (
        <AuthCard title="روش ورود" description="با کد یک‌بارمصرف یا رمز عبور وارد شوید.">
          <div className="flex flex-col gap-3">
            <p className="text-sm text-muted-foreground">
              شماره <span dir="ltr">{phone}</span>
            </p>
            <Button
              type="button"
              size="lg"
              className="h-11 w-full text-base"
              disabled={pending || (waitActive && secondsLeft > 0)}
              onClick={() => void onSendOtp()}
            >
              {pending ? <LoaderCircleIcon className="animate-spin" aria-hidden /> : null}
              {pending ? "در حال ارسال" : waitActive && secondsLeft > 0 ? `دریافت کد تا ${formatWaitDuration(secondsLeft)}` : "دریافت کد"}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="h-11 w-full text-base"
              disabled={pending}
              onClick={() => {
                setPassword("");
                setPasswordError("");
                setStep("password");
              }}
            >
              ورود با رمز عبور
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="lg"
              className="h-11 w-full text-base"
              disabled={pending}
              onClick={() => {
                setNotice("");
                setStep("forgot");
              }}
            >
              فراموشی رمز
            </Button>
            <Button type="button" variant="ghost" size="lg" className="h-11 w-full text-base" disabled={pending} onClick={() => setStep("phone")}>
              ویرایش شماره
            </Button>
          </div>
        </AuthCard>
      ) : null}

      {step === "otp" || step === "forgot-code" ? (
        <AuthCard
          title={step === "otp" ? "کد یک‌بارمصرف" : "کد بازیابی"}
          description={
            <>
              کد شش‌رقمی پیامک‌شده به <span dir="ltr">{phone}</span> را وارد کنید.
            </>
          }
        >
          <form className="flex flex-col gap-5" onSubmit={step === "otp" ? onOtpSubmit : onForgotCodeSubmit} noValidate>
            <OtpField
              code={code}
              error={waitActive && secondsLeft <= 0 ? "" : waitErrorText(codeError, waitActive, secondsLeft)}
              onChange={setCode}
              onClearError={() => setCodeError("")}
            />
            {step === "otp" ? (
              <ReferralField
                value={referral}
                error={referralError}
                onChange={(value) => {
                  setReferral(value);
                  if (cleanupReferralCode(value)) {
                    captureReferralCode(value);
                  } else {
                    clearPendingReferralCode();
                  }
                }}
                onClearError={() => setReferralError("")}
              />
            ) : null}
            <SubmitButton pending={pending} idle={step === "otp" ? "ورود" : "تأیید کد"} busy="در حال بررسی" />
            <ResendButtons
              pending={pending}
              secondsLeft={secondsLeft}
              onResend={() => void onResend(step === "otp" ? "otp" : "forgot")}
              onBack={() => setStep(step === "otp" ? "method" : "forgot")}
            />
          </form>
        </AuthCard>
      ) : null}

      {step === "password" ? (
        <AuthCard title="ورود با رمز" description="شماره و رمز عبور حساب را وارد کنید.">
          <form className="flex flex-col gap-5" onSubmit={onPasswordSubmit} noValidate>
            <PhoneField phone={phone} error={phoneError} onChange={setPhone} onClearError={() => setPhoneError("")} />
            <PasswordField
              id="password"
              label="رمز عبور"
              autoComplete="current-password"
              value={password}
              error={waitActive && secondsLeft <= 0 ? "" : waitErrorText(passwordError, waitActive, secondsLeft)}
              onChange={setPassword}
              onClearError={() => setPasswordError("")}
            />
            <SubmitButton pending={pending} idle="ورود" busy="در حال ورود" disabled={waitActive && secondsLeft > 0} />
            <Button type="button" variant="ghost" size="lg" className="h-11 w-full text-base" disabled={pending} onClick={() => setStep("method")}>
              بازگشت
            </Button>
          </form>
        </AuthCard>
      ) : null}

      {step === "forgot" ? (
        <AuthCard title="فراموشی رمز" description="شماره را وارد کنید. پاسخ همیشه یکسان است.">
          <form className="flex flex-col gap-5" onSubmit={onForgotSubmit} noValidate>
            <PhoneField phone={phone} error={phoneError} onChange={setPhone} onClearError={() => setPhoneError("")} />
            <SubmitButton
              pending={pending}
              idle="ارسال کد بازیابی"
              busy="در حال ارسال"
              disabled={waitActive && secondsLeft > 0}
            />
            <Button type="button" variant="ghost" size="lg" className="h-11 w-full text-base" disabled={pending} onClick={() => setStep("method")}>
              بازگشت
            </Button>
          </form>
        </AuthCard>
      ) : null}

      {step === "forgot-password" ? (
        <AuthCard title="رمز تازه" description="رمز جدید را وارد کنید. بعد از ذخیره باید دوباره وارد شوید.">
          <form className="flex flex-col gap-5" onSubmit={onForgotPasswordSubmit} noValidate>
            <PasswordField
              id="new-password"
              label="رمز عبور جدید"
              autoComplete="new-password"
              value={newPassword}
              error={passwordError}
              onChange={setNewPassword}
              onClearError={() => setPasswordError("")}
            />
            <SubmitButton pending={pending} idle="ذخیره رمز" busy="در حال ذخیره" />
          </form>
        </AuthCard>
      ) : null}

      <Dialog open={promptOpen} onOpenChange={(open) => !open && onPromptSkip()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>رمز عبور بگذارید</DialogTitle>
            <DialogDescription>اختیاری است. می‌توانید الان رمز بگذارید یا بعداً.</DialogDescription>
          </DialogHeader>
          <form className="flex flex-col gap-4" onSubmit={onSetPassword} noValidate>
            <PasswordField
              id="prompt-password"
              label="رمز عبور جدید"
              autoComplete="new-password"
              value={newPassword}
              error={passwordError}
              onChange={setNewPassword}
              onClearError={() => setPasswordError("")}
            />
            <SubmitButton pending={pending} idle="ذخیره رمز" busy="در حال ذخیره" />
            <Button type="button" variant="outline" size="lg" className="h-11 w-full text-base" disabled={pending} onClick={() => void onPromptLater()}>
              بعداً
            </Button>
            <Button type="button" variant="ghost" size="lg" className="h-11 w-full text-base" disabled={pending} onClick={onPromptSkip}>
              رد کردن
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={stepUpOpen} onOpenChange={setStepUpOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>تأیید دوباره</DialogTitle>
            <DialogDescription>برای گذاشتن رمز، یک کد تازه وارد کنید.</DialogDescription>
          </DialogHeader>
          <form className="flex flex-col gap-4" onSubmit={onStepUpSubmit} noValidate>
            <OtpField code={stepUpCode} error={codeError} onChange={setStepUpCode} onClearError={() => setCodeError("")} />
            <SubmitButton pending={pending} idle="تأیید" busy="در حال بررسی" />
            <Button type="button" variant="outline" size="lg" className="h-11 w-full text-base" disabled={pending || secondsLeft > 0} onClick={() => void onStepUpSend()}>
              {secondsLeft > 0 ? `ارسال دوباره تا ${formatWaitDuration(secondsLeft)}` : "ارسال کد"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

function AuthCard({
  title,
  description,
  children,
}: {
  title: string;
  description: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h1 className="text-xl font-medium">{title}</h1>
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function PhoneField({
  phone,
  error,
  onChange,
  onClearError,
}: {
  phone: string;
  error: string;
  onChange: (value: string) => void;
  onClearError: () => void;
}) {
  return (
    <Field data-invalid={error ? true : undefined}>
      <FieldLabel htmlFor="mobile">شماره موبایل</FieldLabel>
      <Input
        id="mobile"
        name="tel"
        type="tel"
        dir="ltr"
        inputMode="tel"
        autoComplete="tel"
        autoFocus
        enterKeyHint="next"
        placeholder={IRAN_MOBILE_EXAMPLE}
        value={phone}
        maxLength={IRAN_MOBILE_INPUT_MAX}
        aria-invalid={Boolean(error)}
        className="h-12 text-base [unicode-bidi:bidi-override] md:text-base"
        onBeforeInput={(event) => {
          const data = event.data ?? "";
          if (data && /\D/.test(toEnglishDigits(data))) {
            event.preventDefault();
          }
        }}
        onChange={(event) => {
          onChange(formatIranMobileInput(event.target.value));
          onClearError();
        }}
      />
      <FieldDescription>
        <span>مثال:</span>{" "}
        <span dir="ltr" className="[unicode-bidi:bidi-override]">
          {IRAN_MOBILE_EXAMPLE}
        </span>
      </FieldDescription>
      <FieldError>{error}</FieldError>
    </Field>
  );
}

function ReferralField({
  value,
  error,
  onChange,
  onClearError,
}: {
  value: string;
  error: string;
  onChange: (value: string) => void;
  onClearError: () => void;
}) {
  return (
    <Field data-invalid={error ? true : undefined}>
      <FieldLabel htmlFor="referral-code">کد دعوت (اختیاری)</FieldLabel>
      <Input
        id="referral-code"
        name="referral-code"
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        enterKeyHint="done"
        dir="ltr"
        maxLength={16}
        value={value}
        aria-invalid={Boolean(error)}
        className="h-12 text-base md:text-base"
        onChange={(event) => {
          onChange(event.target.value);
          onClearError();
        }}
      />
      <FieldDescription>اگر کسی شما را دعوت کرده، کد ۵ نویسه‌ای را وارد کنید.</FieldDescription>
      <FieldError>{error}</FieldError>
    </Field>
  );
}

function PasswordField({
  id,
  label,
  autoComplete,
  value,
  error,
  onChange,
  onClearError,
}: {
  id: string;
  label: string;
  autoComplete: string;
  value: string;
  error: string;
  onChange: (value: string) => void;
  onClearError: () => void;
}) {
  return (
    <Field data-invalid={error ? true : undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        name={id}
        type="password"
        autoComplete={autoComplete}
        enterKeyHint="done"
        maxLength={PASSWORD_MAX}
        value={value}
        aria-invalid={Boolean(error)}
        className="h-12 text-base md:text-base"
        onChange={(event) => {
          onChange(event.target.value);
          onClearError();
        }}
      />
      <FieldError>{error}</FieldError>
    </Field>
  );
}

function OtpField({
  code,
  error,
  onChange,
  onClearError,
}: {
  code: string;
  error: string;
  onChange: (value: string) => void;
  onClearError: () => void;
}) {
  return (
    <Field data-invalid={error ? true : undefined}>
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
        aria-invalid={Boolean(error)}
        className="h-12 text-center text-base tracking-[0.4em] md:text-base"
        onChange={(event) => {
          onChange(toEnglishDigits(event.target.value).replace(/\D/g, "").slice(0, OTP_LENGTH));
          onClearError();
        }}
      />
      <FieldDescription>کد در محیط توسعه در لاگ سرور چاپ می‌شود.</FieldDescription>
      <FieldError>{error}</FieldError>
    </Field>
  );
}

function SubmitButton({
  pending,
  idle,
  busy,
  disabled = false,
}: {
  pending: boolean;
  idle: string;
  busy: string;
  disabled?: boolean;
}) {
  return (
    <Button type="submit" size="lg" className="h-11 w-full text-base" disabled={pending || disabled}>
      {pending ? <LoaderCircleIcon className="animate-spin" aria-hidden /> : null}
      {pending ? busy : idle}
    </Button>
  );
}

function ResendButtons({
  pending,
  secondsLeft,
  onResend,
  onBack,
}: {
  pending: boolean;
  secondsLeft: number;
  onResend: () => void;
  onBack: () => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Button type="button" variant="outline" size="lg" className="h-11 w-full text-base" disabled={pending || secondsLeft > 0} onClick={onResend}>
        {secondsLeft > 0 ? `ارسال دوباره تا ${formatWaitDuration(secondsLeft)}` : "ارسال دوباره"}
      </Button>
      <Button type="button" variant="ghost" size="lg" className="h-11 w-full text-base" disabled={pending} onClick={onBack}>
        بازگشت
      </Button>
    </div>
  );
}

async function restoreSession({
  onSignedIn,
  onSignedOut,
  onBlocked,
  onUnavailable,
}: {
  onSignedIn: () => void;
  onSignedOut: () => void;
  onBlocked: (message: string) => void;
  onUnavailable: (message: string) => void;
}) {
  try {
    await ensureCsrf();
  } catch {
    onUnavailable("سرویس موقتاً در دسترس نیست. چند دقیقه دیگر تلاش کنید.");
    return;
  }
  const session = await readSession();
  if (session.status === "signed-in") {
    onSignedIn();
    return;
  }
  if (session.status === "blocked") {
    onBlocked(session.code === "ACCOUNT_SUSPENDED" ? "این حساب تعلیق شده است." : "این حساب غیرفعال است.");
    return;
  }
  if (session.status === "unavailable") {
    onUnavailable("سرویس موقتاً در دسترس نیست. چند دقیقه دیگر تلاش کنید.");
    return;
  }
  onSignedOut();
}

function readMobile(phone: string, setError: (message: string) => void): string {
  const mobile = normalizeIranMobile(phone);
  if (mobile) {
    setError("");
    return mobile;
  }
  setError(phone.trim() ? `شماره موبایل معتبر نیست. مثال: ${IRAN_MOBILE_EXAMPLE}` : "شماره موبایل را وارد کنید.");
  return "";
}

function readOtp(code: string, setError: (message: string) => void): string {
  const digits = toEnglishDigits(code).replace(/\D/g, "");
  if (digits.length === OTP_LENGTH) {
    setError("");
    return digits;
  }
  setError("کد شش‌رقمی را کامل وارد کنید.");
  return "";
}

function isPasswordLength(value: string): boolean {
  return value.length >= PASSWORD_MIN && value.length <= PASSWORD_MAX;
}

function handleAuthFailure({
  error,
  setError,
  setBlockedMessage,
  setStep,
  includeRetry = true,
}: {
  error: unknown;
  setError: (message: string) => void;
  setBlockedMessage: (message: string) => void;
  setStep: (step: Step) => void;
  includeRetry?: boolean;
}) {
  if (isBlockedAccount(error)) {
    setBlockedMessage(authErrorMessage(error));
    setStep("blocked");
    return;
  }
  setError(authErrorMessage(error, "ورود انجام نشد. دوباره تلاش کنید.", { includeRetry }));
}

function startRetryWait(
  error: unknown,
  setSecondsLeft: (seconds: number) => void,
  setWaitActive: (active: boolean) => void,
) {
  if (!errorHasRetry(error)) {
    setWaitActive(false);
    return;
  }
  setSecondsLeft(retryAfterSeconds(readRetryAfter(error)));
  setWaitActive(true);
}

function waitErrorText(message: string, waitActive: boolean, secondsLeft: number): string {
  if (!waitActive || secondsLeft <= 0) {
    return message;
  }
  return `${message} ${formatWaitDuration(secondsLeft)} دیگر تلاش کنید.`;
}

function errorHasRetry(error: unknown): boolean {
  return Boolean(error && typeof error === "object" && "retryAfter" in error && (error as { retryAfter: string | null }).retryAfter);
}

function readRetryAfter(error: unknown): string | null {
  if (error && typeof error === "object" && "retryAfter" in error) {
    return (error as { retryAfter: string | null }).retryAfter;
  }
  return null;
}

function isStepUp(error: unknown): boolean {
  return Boolean(error && typeof error === "object" && "code" in error && (error as { code: string }).code === "STEP_UP_REQUIRED");
}

export type { AuthUser };
