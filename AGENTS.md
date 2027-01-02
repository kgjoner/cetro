# Project guidance

This repository is the home of a local-first desktop application for personal organization. **React, Vite, and Tailwind CSS** for the TypeScript UI and **Rust with Tauri for the application backend**. Use **SQLite** for local persistence and **pnpm** for JavaScript package management. Use **Playwright** for UI end-to-end testing.

## Product model

- Read [the product brief](docs/product-brief.md) before changing the domain model or user experience.
- Keep the five proposed concepts distinct: goals, areas, projects, initiatives, and tasks.
- A workflow status answers “where is this item in its flow?” An item type answers “what kind of item is this?” Do not combine those concepts.
- Prefer local-first personal use. Do not introduce accounts, collaboration, or hosted services without a product decision.

## Rules for working in this repository

- Break pages into small, reusable components that reflect the product model.
- Prefer tailwind utility classes for styling over custom CSS.
- Prefer rem units for sizing rather than px to maintain scalability and accessibility.
- Use semantic tokens for colors and fonts rather than hardcoding values.
- Keep the type scale consistent, using defined font tokens for hierarchy.
- Always write accessible and semantic HTML.
- Ensure Playwright tests cover critical user flows and edge cases. The end-to-end suite must have a 100% pass rate in CI. Unit coverage for focused TypeScript logic must remain at or above 80% for statements and branches, and source coverage must be reported.
- Record product decisions and open questions in the docs instead of silently making foundational assumptions in code.
- Keep the product notes concise and update them when a decision changes.