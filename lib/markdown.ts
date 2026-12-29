import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import remarkRehype from "remark-rehype";
import rehypeRaw from "rehype-raw";
import rehypeHighlight from "rehype-highlight";
import rehypeKatex from "rehype-katex";
import rehypeStringify from "rehype-stringify";

interface HastNode {
  type: string;
  tagName?: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
}

const BLOCKED_TAGS = new Set([
  "script",
  "style",
  "iframe",
  "frame",
  "frameset",
  "object",
  "embed",
  "applet",
  "base",
  "link",
  "meta",
  "noscript",
  "template",
  "form",
  "textarea",
  "select",
  "button",
  "svg",
  "math",
]);

const URL_ATTRS = new Set(["href", "src", "poster", "cite", "xlinkHref", "xlink:href"]);
const SAFE_DATA_IMAGE_RE = /^data:image\/(png|jpeg|jpg|gif|webp);base64,[a-z0-9+/=\s]+$/i;
const HAS_SCHEME_RE = /^[a-z][a-z0-9+.-]*:/i;
const UNSAFE_CSS_RE = /(@import|expression\s*\(|javascript:|vbscript:|url\s*\(|-moz-binding)/i;

function isSafeUrl(raw: string): boolean {
  // Strip ASCII control characters and whitespace that browsers ignore when parsing schemes
  const cleaned = raw.replace(/[\u0000-\u0020\u007f]+/g, "").trim();
  if (!cleaned) return true;
  if (cleaned.startsWith("#") || cleaned.startsWith("/")) return true;
  if (!HAS_SCHEME_RE.test(cleaned)) return true;
  if (/^https?:/i.test(cleaned) || /^mailto:/i.test(cleaned)) return true;
  return SAFE_DATA_IMAGE_RE.test(cleaned);
}

function sanitizeProperties(tagName: string, props: Record<string, unknown>): Record<string, unknown> {
  const next: Record<string, unknown> = {};

  for (const [key, val] of Object.entries(props)) {
    const lower = key.toLowerCase();
    if (lower.startsWith("on") || lower === "srcdoc" || lower === "formaction") {
      continue;
    }
    if (URL_ATTRS.has(key) || URL_ATTRS.has(lower)) {
      if (typeof val !== "string" || !isSafeUrl(val)) continue;
    }
    if (lower === "style") {
      if (typeof val !== "string" || UNSAFE_CSS_RE.test(val)) continue;
    }
    next[key] = val;
  }

  if (tagName === "input") {
    next.type = "checkbox";
    next.disabled = true;
  }

  return next;
}

function sanitizeChildren(nodes: HastNode[]): HastNode[] {
  const out: HastNode[] = [];

  for (const node of nodes) {
    if (node.type === "element") {
      const tag = (node.tagName ?? "").toLowerCase();
      if (BLOCKED_TAGS.has(tag)) continue;

      if (tag === "input") {
        const inputType = String(node.properties?.type ?? "").toLowerCase();
        if (inputType !== "checkbox") continue;
      }

      const sanitized: HastNode = {
        ...node,
        properties: sanitizeProperties(tag, node.properties ?? {}),
        children: node.children ? sanitizeChildren(node.children) : [],
      };
      out.push(sanitized);
    } else {
      out.push(node);
    }
  }

  return out;
}

/** Strips dangerous raw HTML elements, event handlers, and unsafe URLs before highlighting/KaTeX. */
function rehypeSanitizeHtml() {
  return (tree: HastNode) => {
    if (tree.children) {
      tree.children = sanitizeChildren(tree.children);
    }
  };
}

export async function markdownToHtml(md: string): Promise<string> {
  const result = await unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkMath)
    .use(remarkRehype, { allowDangerousHtml: true })
    .use(rehypeRaw)
    .use(rehypeSanitizeHtml)
    .use(rehypeHighlight, { plainText: ["mermaid"] })
    .use(rehypeKatex)
    .use(rehypeStringify)
    .process(md);
  return String(result);
}
