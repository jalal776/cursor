import preview from "../../../.storybook/preview";

import { Field, FieldError, FieldLabel } from "./field";
import { Input } from "./input";

const meta = preview.meta({
  title: "Molecules/FormField",
  component: Field,
});

export const Valid = meta.story({
  render: () => (
    <Field className="w-72">
      <FieldLabel htmlFor="email-valid">ایمیل</FieldLabel>
      <Input id="email-valid" type="email" defaultValue="name@example.com" />
    </Field>
  ),
});

export const Invalid = meta.story({
  render: () => (
    <Field className="w-72" data-invalid>
      <FieldLabel htmlFor="email-invalid">ایمیل</FieldLabel>
      <Input id="email-invalid" type="email" defaultValue="نگار" aria-invalid />
      <FieldError>ایمیل معتبر نیست.</FieldError>
    </Field>
  ),
});

export const Disabled = meta.story({
  render: () => (
    <Field className="w-72" data-disabled>
      <FieldLabel htmlFor="email-disabled">ایمیل</FieldLabel>
      <Input id="email-disabled" defaultValue="name@example.com" disabled />
    </Field>
  ),
});
