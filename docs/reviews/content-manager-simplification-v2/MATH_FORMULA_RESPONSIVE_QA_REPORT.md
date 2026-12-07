# MATH FORMULA RESPONSIVE QA REPORT

- **Fix:** Bổ sung `.katex-display { overflow-x: auto; overflow-y: hidden; max-width: 100%; padding-bottom: 0.25rem; }` tại [styles.css](file:///d:/TN/frontend/src/styles.css) để công thức KaTeX dài cuộn ngang trong container, không tràn trang ở 375px/768px/1440px và không cắt ký hiệu toán học.
- **Verification:** `eslint` 0 errors (8 warnings), `tsc --noEmit` PASS, `vite build` PASS, `vitest` 19/19 PASS.
