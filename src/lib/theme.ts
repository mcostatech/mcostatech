export const themeStorageKey = "mcostatech-theme";
export const darkThemeQuery = "(prefers-color-scheme: dark)";

// A escolha manual precisa ser aplicada antes de o navegador pintar a página.
export const initializeTheme = `
  try {
    const theme = localStorage.getItem(${JSON.stringify(themeStorageKey)});
    if (theme === "dark" || theme === "light") {
      document.documentElement.dataset.theme = theme;
    }
  } catch {}
`;
