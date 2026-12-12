import preview from "../../../../.storybook/preview";

import { LoginForm } from "./login-form";

const meta = preview.meta({
  title: "Features/LoginForm",
  component: LoginForm,
  parameters: { layout: "centered" },
});

export const Phone = meta.story({});

export const Code = meta.story({
  args: { initialStep: "code", initialPhone: "۰۹۱۲ ۳۴۵ ۶۷۸۹" },
});
