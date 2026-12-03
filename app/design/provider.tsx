"use client";

import { MantineProvider } from "@mantine/core";
import { cssVariablesResolver, theme } from "./theme";

// cssVariablesResolver は関数で、Server Component の layout から Client Component の MantineProvider へ渡せないため、
// ここで包む
export function DesignProvider({ children }: { children: React.ReactNode }) {
  return (
    <MantineProvider
      theme={theme}
      cssVariablesResolver={cssVariablesResolver}
      forceColorScheme="light"
    >
      {children}
    </MantineProvider>
  );
}
