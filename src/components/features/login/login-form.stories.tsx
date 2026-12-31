import { expect, within } from "storybook/test";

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
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("button", { name: "دریافت کد" })).toBeEnabled();
    await expect(canvas.getByRole("button", { name: "دریافت کد" })).toHaveTextContent("دریافت کد");
  },
});

export const Code = meta.story({
  args: { initialStep: "otp", initialPhone: "۰۹۱۲ ۳۴۵ ۶۷۸۹", initialReferral: "a1-b2c" },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByLabelText("کد دعوت (اختیاری)")).toHaveValue("A1B2C");
  },
});

export const Password = meta.story({
  args: { initialStep: "password", initialPhone: "۰۹۱۲ ۳۴۵ ۶۷۸۹" },
});

export const Forgot = meta.story({
  args: { initialStep: "forgot", initialPhone: "۰۹۱۲ ۳۴۵ ۶۷۸۹" },
});
