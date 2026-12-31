## Browser verification

- Use file://absolute-file-path for quick ui checks. Don't start web server unless needed.
- Prefer the integrated browser for visual review, responsive layout checks, and interactive UX verification.
- Use Playwright/headless Chromium for repeatable automated tests or capabilities unavailable in the integrated browser.
- Avoid running browser processes outside the Codex sandbox unless necessary. Explain the specific limitation before requesting escalation.
