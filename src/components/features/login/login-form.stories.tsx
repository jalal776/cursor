import preview from "../../../../.storybook/preview";

import { LoginForm } from "./login-form";

const meta = preview.meta({
  title: "Features/LoginForm",
  component: LoginForm,
  parameters: { layout: "centered" },
  args: { skipRestore: true },
});

export const Phone = meta.story({});

export const Method = meta.story({
  args: { initialStep: "method", initialPhone: "۰۹۱۲ ۳۴۵ ۶۷۸۹" },
});

export const Code = meta.story({
  args: { initialStep: "otp", initialPhone: "۰۹۱۲ ۳۴۵ ۶۷۸۹" },
});

export const Password = meta.story({
  args: { initialStep: "password", initialPhone: "۰۹۱۲ ۳۴۵ ۶۷۸۹" },
});

export const Forgot = meta.story({
  args: { initialStep: "forgot", initialPhone: "۰۹۱۲ ۳۴۵ ۶۷۸۹" },
});
