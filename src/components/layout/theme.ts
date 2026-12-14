import { useEffect, useState } from "react";

const KEY = "dc-admin-theme";

/** Dark is the Dream Capital default; the choice is kept in this browser. */
export function useTheme(): ["dark" | "light", (t: "dark" | "light") => void] {
  const [theme, setTheme] = useState<"dark" | "light">(() => (document.documentElement.classList.contains("dark") ? "dark" : "light"));
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    document.documentElement.style.colorScheme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#050505" : "#F4F3F1");
    try {
      localStorage.setItem(KEY, theme);
    } catch {
      /* not kept */
    }
  }, [theme]);
  return [theme, setTheme];
}
