// Tailwind theme for the app (was inline for the play CDN until v50). tools/build.js scans src/ with it and inlines
// the generated CSS, so the published page loads no Tailwind script.
// Every color is an HSL triplet token, so light / dark / high-contrast swap at the token level.
// Font sizes are rem, so the 글자 크기 setting (and the browser's own text size) scales the whole page.
const c = (v) => `hsl(var(--${v}) / <alpha-value>)`;
module.exports = {
  theme: {
    extend: {
      colors: {
        border: c("border"), input: c("input"), ring: c("ring"), background: c("background"), foreground: c("foreground"), page: c("page"),
        primary: { DEFAULT: c("primary"), foreground: c("primary-foreground") },
        secondary: { DEFAULT: c("secondary"), foreground: c("secondary-foreground") },
        muted: { DEFAULT: c("muted"), foreground: c("muted-foreground") },
        accent: { DEFAULT: c("accent"), foreground: c("accent-foreground") },
        card: { DEFAULT: c("card"), foreground: c("card-foreground") },
        destructive: { DEFAULT: c("destructive"), container: c("destructive-container"), on: c("destructive-on") },
        success: { DEFAULT: c("success"), container: c("success-container"), on: c("success-on") },
        warning: { DEFAULT: c("warning"), container: c("warning-container"), on: c("warning-on") },
        brand: c("brand"), food: c("food"), ride: c("ride"), scope: c("scope"), star: c("star"),
        tonal: { DEFAULT: c("tonal"), foreground: c("tonal-foreground") },
      },
      fontSize: {
        xs: ["0.8125rem", "1.15rem"], sm: ["0.9375rem", "1.4rem"], base: ["1.0625rem", "1.6rem"],
        lg: ["1.1875rem", "1.6rem"], xl: ["1.3125rem", "1.7rem"], "2xl": ["1.5rem", "1.9rem"], "3xl": ["1.875rem", "2.2rem"],
      },
      // M3 shape scale: xs 4 (DEFAULT) · sm 8 · md/lg 12 · xl 16 · 2xl 28 (cards, sheets) · full.
      borderRadius: { DEFAULT: "4px", sm: "8px", md: "12px", lg: "12px", xl: "16px", "2xl": "28px" },
      fontFamily: { sans: ["Roboto Flex", "Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", "system-ui", "sans-serif"] },
    },
  },
};
