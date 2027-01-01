"use client";

import { createContext, useContext } from "react";
import { content, type Locale } from ".";

const LocaleContext = createContext<Locale>("zh");

// Only the locale crosses the server boundary: copy contains functions, which cannot be serialized.
export function CopyProvider({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  return <LocaleContext value={locale}>{children}</LocaleContext>;
}

export const useLocale = () => useContext(LocaleContext);
export const useCopy = () => content[useLocale()];
