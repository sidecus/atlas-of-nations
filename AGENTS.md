## Browser verification

- Use file://absolutepath as much as possible instead of http for quick browser verification.
- Prefer the integrated browser for visual review, responsive layout checks, and interactive UX verification.
- Use Playwright/headless Chromium for repeatable automated tests or capabilities unavailable in the integrated browser.
- Avoid running browser processes outside the Codex sandbox unless necessary. Explain the specific limitation before requesting escalation.
