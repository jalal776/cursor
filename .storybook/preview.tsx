import { useEffect, type ReactNode } from "react";
import { Vazirmatn } from "next/font/google";
import { definePreview } from "@storybook/nextjs-vite";
import addonA11y from "@storybook/addon-a11y";
import addonDocs from "@storybook/addon-docs";

import { DirectionProvider } from "../src/components/ui/direction";
import { TooltipProvider } from "../src/components/ui/tooltip";

import "../src/app/globals.css";

const vazirmatn = Vazirmatn({
  subsets: ["arabic", "latin"],
  variable: "--font-sans",
  display: "swap",
});

function StoryFrame({
  direction,
  dark,
  children,
}: {
  direction: "rtl" | "ltr";
  dark: boolean;
  children: ReactNode;
}) {
  useEffect(() => {
    const root = document.documentElement;
    root.lang = direction === "rtl" ? "fa" : "en";
    root.dir = direction;
    root.classList.toggle("dark", dark);
    root.classList.add(vazirmatn.variable, vazirmatn.className);
  }, [direction, dark]);

  return (
    <div className={`${vazirmatn.variable} ${vazirmatn.className} min-h-40 bg-background text-foreground`}>
      <DirectionProvider direction={direction}>
        <TooltipProvider>{children}</TooltipProvider>
      </DirectionProvider>
    </div>
  );
}

export default definePreview({
  addons: [addonA11y(), addonDocs()],
  initialGlobals: {
    theme: "light",
    direction: "rtl",
  },
  globalTypes: {
    theme: {
      description: "رنگ زمینه",
      toolbar: {
        title: "زمینه",
        icon: "circlehollow",
        items: [
          { value: "light", title: "روشن" },
          { value: "dark", title: "تیره" },
        ],
        dynamicTitle: true,
      },
    },
    direction: {
      description: "جهت متن",
      toolbar: {
        title: "جهت",
        icon: "transfer",
        items: [
          { value: "rtl", title: "RTL" },
          { value: "ltr", title: "LTR" },
        ],
        dynamicTitle: true,
      },
    },
  },
  decorators: [
    (Story, context) => {
      const globals = context.globals as { theme?: string; direction?: string };
      const direction = globals.direction === "ltr" ? "ltr" : "rtl";
      const dark = globals.theme === "dark";

      return (
        <StoryFrame direction={direction} dark={dark}>
          <Story />
        </StoryFrame>
      );
    },
  ],
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
    a11y: {
      test: "todo",
    },
  },
});
