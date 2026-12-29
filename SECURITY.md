# Security Policy

## Supported Versions

Only the latest release of MarkPDF receives security fixes.

| Version | Supported |
|---------|-----------|
| 1.x     | ✅        |
| < 1.0   | ❌        |

## Reporting a Vulnerability

**Please do not open a public GitHub issue for security vulnerabilities.**

If you discover a security issue, report it privately so it can be assessed and patched before public disclosure:

1. Go to the **Security** tab of this repository.
2. Click **Report a vulnerability** to open a private advisory.
3. Include as much detail as possible:
   - A description of the vulnerability and its potential impact
   - Steps to reproduce or a proof-of-concept
   - Affected versions
   - Any suggested mitigations, if known

You will receive an acknowledgement within **48 hours** and a status update within **7 days**.

## Scope

MarkPDF is a **self-hosted** application that runs entirely on your local machine. The attack surface is limited to:

- The Next.js server process (runs locally on `localhost:3000` by default)
- The Puppeteer-based PDF generation endpoint (`/api/generate-pdf`)
- Markdown parsing and HTML rendering in the browser preview

Out of scope:
- Vulnerabilities that require physical access to the machine running the server
- Denial-of-service via extremely large Markdown inputs (a known trade-off for a local tool)

## Disclosure Policy

Once a fix is released, the vulnerability will be disclosed publicly via a GitHub Security Advisory. Credit will be given to the reporter unless anonymity is requested.
