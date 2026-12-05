/**
 * ============================================================================
 *  BRANDING — single source of truth for white-labelling this application
 * ============================================================================
 *
 *  Everything a vendor swap needs lives here (or in the matching CSS brand
 *  palette at the top of `src/index.css`):
 *
 *   - app / company name, tagline, document title
 *   - logo files (full logo, compact mark) and favicon
 *   - theme storage key + default mode
 *   - brand colours: `src/index.css` → `:root` / `.dark` "BRAND PALETTE" block
 *
 *  Nothing else in the codebase should hard-code the product name or a logo
 *  path: use `<BrandLogo />` / `BrandName` or `branding.*`.
 */

export const branding = {
  /** Legal / marketing name shown in the UI */
  companyName: "NZ Auto",
  /** Product name (sidebar, login, loaders) */
  appName: "NZ Auto",
  /** Short label for tight spaces (badges, favicon alt, mobile) */
  appShortName: "NZA",
  /** Sub headline under the logo (login screen) */
  tagline: "Warehouse Management System",
  /** Used for `document.title` */
  documentTitle: "NZ Auto — Warehouse Management System",
  /** Text used while the app boots / verifies permissions */
  loadingText: "Loading NZ Auto...",

  /** Brand assets — replace the files in `public/` (or point at a CDN URL) */
  logo: {
    /** Full horizontal logo (sidebar expanded, login, mobile header) */
    full: "/pnglogo-1.png",
    /** Square/compact mark (collapsed sidebar, favicons, email) */
    mark: "/pnglogo-1.png",
    /** Browser tab icon — use a small (≤64px) file, not the full logo */
    favicon: "/pnglogo-1.png",
    /** Base alt text; screen readers get `alt={`${companyName} logo`}` */
    alt: "NZ Auto logo",
  },

  /** Persisted theme preference (see `ThemeProvider`) */
  theme: {
    storageKey: "wms-theme-preference",
    defaultTheme: "system" as "light" | "dark" | "system",
    /** `<meta name="theme-color">` for mobile browser chrome (light / dark) */
    browserColor: {
      light: "#ffffff",
      dark: "#0b1120",
    },
  },

  /** Optional contact details for footer / support copy */
  support: {
    email: "",
    phone: "",
  },
} as const;

export type Branding = typeof branding;

/** Full logo path, falling back to the compact mark. */
export const getLogoSrc = () => branding.logo.full || branding.logo.mark;

/**
 * Applies the runtime branding (title, favicon, mobile browser colour).
 * Called once from `main.tsx`, so swapping a vendor never requires editing
 * `index.html`.
 */
export function applyBranding(): void {
  if (typeof document === "undefined") return;

  document.title = branding.documentTitle;

  // Favicon
  if (branding.logo.favicon) {
    let icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!icon) {
      icon = document.createElement("link");
      icon.rel = "icon";
      document.head.appendChild(icon);
    }
    icon.type = branding.logo.favicon.endsWith(".svg")
      ? "image/svg+xml"
      : "image/png";
    icon.href = branding.logo.favicon;
  }

  // Apple touch icon (mobile home screen)
  if (branding.logo.favicon) {
    let appleIcon = document.querySelector<HTMLLinkElement>(
      'link[rel="apple-touch-icon"]'
    );
    if (!appleIcon) {
      appleIcon = document.createElement("link");
      appleIcon.rel = "apple-touch-icon";
      document.head.appendChild(appleIcon);
    }
    appleIcon.href = branding.logo.favicon;
  }

  // Mobile browser chrome colour (follows the active theme)
  const isDark = document.documentElement.classList.contains("dark");
  let themeColor = document.querySelector<HTMLMetaElement>(
    'meta[name="theme-color"]'
  );
  if (!themeColor) {
    themeColor = document.createElement("meta");
    themeColor.name = "theme-color";
    document.head.appendChild(themeColor);
  }
  themeColor.content = isDark
    ? branding.theme.browserColor.dark
    : branding.theme.browserColor.light;
}
