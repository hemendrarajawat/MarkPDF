# Contributing to MarkPDF

Thank you for taking the time to contribute! MarkPDF is an open-source project and every contribution — whether it's a bug fix, a new feature, an improvement to the docs, or a helpful issue report — is genuinely appreciated.

Please read this guide before opening an issue or pull request to keep the process smooth for everyone.

---

## Code of Conduct

This project adheres to a [Code of Conduct](CODE_OF_CONDUCT.md). By participating you agree to uphold it. Please report unacceptable behaviour to the maintainers via GitHub Issues.

---

## Reporting Bugs

1. **Search first** — check [existing issues](https://github.com/hemendrarajawat/MarkPDF/issues) to avoid duplicates.
2. **Open a new issue** using the **Bug report** template.
3. Add the label **`bug`** and fill in all requested fields:
   - Steps to reproduce
   - Expected vs. actual behaviour
   - Your environment (OS, browser, Node.js version)
4. Attach a screenshot or a minimal Markdown snippet that triggers the issue if possible.

---

## Suggesting Features

1. **Search first** — the feature may already be planned or discussed.
2. **Open a new issue** using the **Feature request** template.
3. Add the label **`enhancement`** and explain:
   - The problem the feature solves
   - Your proposed solution
   - Any alternatives you considered

---

## Development Setup

```bash
# 1. Fork the repository on GitHub, then clone your fork
git clone https://github.com/hemendrarajawat/MarkPDF.git
cd MarkPDF

# 2. Install dependencies
npm install

# 3. Start the development server
npm run dev
# → http://localhost:3000

# 4. Run a production build to catch type errors
npm run build
```

No additional environment variables or external services are required — MarkPDF is intentionally stateless and self-contained.

---

## Pull Request Process

1. **Fork** the repository and create a branch from `main`:
   ```bash
   git checkout -b feat/my-new-feature
   # or
   git checkout -b fix/the-broken-thing
   ```

2. **Make your changes.** Keep commits focused; one logical change per commit.

3. **Follow the commit message format** (see below).

4. **Ensure the build passes:**
   ```bash
   npm run build
   ```

5. **Open a pull request** against the `main` branch.
   - Fill in the PR template completely.
   - Link any related issues with `Closes #<number>`.

6. A maintainer will review your PR. Address any requested changes and push to the same branch — the PR updates automatically.

---

## Commit Message Format

This project uses [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>(<optional scope>): <short description>

[optional body]

[optional footer]
```

**Types:**

| Type       | When to use                                      |
|------------|--------------------------------------------------|
| `feat`     | A new feature                                    |
| `fix`      | A bug fix                                        |
| `docs`     | Documentation-only changes                       |
| `style`    | Formatting, whitespace (no logic change)         |
| `refactor` | Code restructuring without feature/fix changes   |
| `perf`     | Performance improvements                         |
| `test`     | Adding or correcting tests                       |
| `chore`    | Build system, dependency, or tooling changes     |

**Examples:**

```
feat(fonts): add IBM Plex Serif to Serif category
fix(preview): prevent Mermaid re-render on unrelated state changes
docs: add custom CSS examples to README
chore: update Puppeteer to v24
```

---

## Code Style

- **TypeScript strict mode** is enabled — no `any` unless absolutely unavoidable.
- **No unused imports or variables** — the TypeScript compiler will catch these.
- **Follow existing patterns** — before introducing a new abstraction, check how similar problems are solved elsewhere in the codebase.
- **No comments explaining *what* code does** — good names do that. Comments are for the *why*: hidden constraints, non-obvious invariants, workarounds.
- **No new dependencies** without prior discussion in an issue.

---

## Review Process

- All pull requests are reviewed by at least one maintainer before merging.
- Reviews focus on correctness, code quality, and consistency with the existing codebase.
- Be patient — maintainers are volunteers. You will receive feedback or a merge within a reasonable timeframe.
- If your PR has been open for more than two weeks without activity, feel free to leave a polite comment.

---

Thank you again for contributing to MarkPDF!
