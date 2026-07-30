"use client";

import { useEffect } from "react";
import { isAfterDark } from "@/lib/after-dark";

/** Applies `after-dark` class on <body> between 22:00–05:00. */
export function AfterDarkBodyClass() {
  useEffect(() => {
    const apply = () => {
      document.body.classList.toggle("after-dark", isAfterDark());
    };
    apply();
    const id = window.setInterval(apply, 60_000);
    return () => {
      clearInterval(id);
      document.body.classList.remove("after-dark");
    };
  }, []);
  return null;
}
