export type Font = string;

export interface FontEntry {
  name: string;
  url: string;
  stack: string; // CSS font-family stack
  label?: string; // optional short label
}

export const FONT_CATEGORIES: Record<string, FontEntry[]> = {
  "Professional": [
    { name: "Inter",          url: "https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap",                              stack: "'Inter', system-ui, sans-serif" },
    { name: "DM Sans",        url: "https://fonts.googleapis.com/css2?family=DM+Sans:ital,wght@0,400;0,500;0,700;1,400&display=swap",                   stack: "'DM Sans', system-ui, sans-serif" },
    { name: "Work Sans",      url: "https://fonts.googleapis.com/css2?family=Work+Sans:ital,wght@0,400;0,500;0,600;0,700;1,400&display=swap",           stack: "'Work Sans', system-ui, sans-serif" },
    { name: "IBM Plex Sans",  url: "https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:ital,wght@0,400;0,500;0,600;1,400&display=swap",             stack: "'IBM Plex Sans', system-ui, sans-serif" },
    { name: "Barlow",         url: "https://fonts.googleapis.com/css2?family=Barlow:ital,wght@0,400;0,600;0,700;1,400&display=swap",                    stack: "'Barlow', system-ui, sans-serif" },
    { name: "Nunito Sans",    url: "https://fonts.googleapis.com/css2?family=Nunito+Sans:ital,wght@0,400;0,600;0,700;1,400&display=swap",               stack: "'Nunito Sans', system-ui, sans-serif" },
  ],
  "Serif / Classic": [
    { name: "Merriweather",   url: "https://fonts.googleapis.com/css2?family=Merriweather:ital,wght@0,300;0,400;0,700;1,400&display=swap",              stack: "'Merriweather', Georgia, serif" },
    { name: "Lora",           url: "https://fonts.googleapis.com/css2?family=Lora:ital,wght@0,400;0,600;0,700;1,400&display=swap",                      stack: "'Lora', Georgia, serif" },
    { name: "Playfair Display", url: "https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,600;0,700;1,400&display=swap",        stack: "'Playfair Display', Georgia, serif" },
    { name: "EB Garamond",    url: "https://fonts.googleapis.com/css2?family=EB+Garamond:ital,wght@0,400;0,500;0,700;1,400&display=swap",               stack: "'EB Garamond', Georgia, serif" },
    { name: "Crimson Pro",    url: "https://fonts.googleapis.com/css2?family=Crimson+Pro:ital,wght@0,400;0,600;1,400&display=swap",                     stack: "'Crimson Pro', Georgia, serif" },
    { name: "Source Serif 4", url: "https://fonts.googleapis.com/css2?family=Source+Serif+4:ital,wght@0,300;0,400;0,600;1,400&display=swap",            stack: "'Source Serif 4', Georgia, serif" },
  ],
  "Casual / Friendly": [
    { name: "Quicksand",      url: "https://fonts.googleapis.com/css2?family=Quicksand:wght@400;500;600;700&display=swap",                              stack: "'Quicksand', system-ui, sans-serif" },
    { name: "Nunito",         url: "https://fonts.googleapis.com/css2?family=Nunito:ital,wght@0,400;0,600;0,700;1,400&display=swap",                    stack: "'Nunito', system-ui, sans-serif" },
    { name: "Poppins",        url: "https://fonts.googleapis.com/css2?family=Poppins:ital,wght@0,400;0,500;0,600;0,700;1,400&display=swap",             stack: "'Poppins', system-ui, sans-serif" },
  ],
  "Handwriting": [
    { name: "Caveat",         url: "https://fonts.googleapis.com/css2?family=Caveat:wght@400;500;600;700&display=swap",                                 stack: "'Caveat', cursive" },
    { name: "Dancing Script", url: "https://fonts.googleapis.com/css2?family=Dancing+Script:wght@400;500;600;700&display=swap",                         stack: "'Dancing Script', cursive" },
    { name: "Pacifico",       url: "https://fonts.googleapis.com/css2?family=Pacifico&display=swap",                                                    stack: "'Pacifico', cursive" },
    { name: "Satisfy",        url: "https://fonts.googleapis.com/css2?family=Satisfy&display=swap",                                                     stack: "'Satisfy', cursive" },
  ],
  "Typewriter": [
    { name: "Courier Prime",  url: "https://fonts.googleapis.com/css2?family=Courier+Prime:ital,wght@0,400;0,700;1,400&display=swap",                   stack: "'Courier Prime', 'Courier New', monospace" },
    { name: "Special Elite",  url: "https://fonts.googleapis.com/css2?family=Special+Elite&display=swap",                                               stack: "'Special Elite', 'Courier New', monospace" },
    { name: "Cutive Mono",    url: "https://fonts.googleapis.com/css2?family=Cutive+Mono&display=swap",                                                 stack: "'Cutive Mono', 'Courier New', monospace" },
  ],
  "Technical / Robotic": [
    { name: "Roboto Mono",    url: "https://fonts.googleapis.com/css2?family=Roboto+Mono:wght@400;500;600&display=swap",                                stack: "'Roboto Mono', ui-monospace, monospace" },
    { name: "Share Tech Mono",url: "https://fonts.googleapis.com/css2?family=Share+Tech+Mono&display=swap",                                             stack: "'Share Tech Mono', ui-monospace, monospace" },
    { name: "Orbitron",       url: "https://fonts.googleapis.com/css2?family=Orbitron:wght@400;500;600;700&display=swap",                               stack: "'Orbitron', system-ui, sans-serif" },
    { name: "Exo 2",          url: "https://fonts.googleapis.com/css2?family=Exo+2:ital,wght@0,400;0,500;0,600;1,400&display=swap",                     stack: "'Exo 2', system-ui, sans-serif" },
  ],
};

export const ALL_FONTS: FontEntry[] = Object.values(FONT_CATEGORIES).flat();

export function getFontEntry(name: string): FontEntry {
  return ALL_FONTS.find((f) => f.name === name) ?? ALL_FONTS[0];
}

export function getFontUrl(name: string): string {
  return getFontEntry(name).url;
}

export function getFontStack(name: string): string {
  return getFontEntry(name).stack;
}

export const DEFAULT_FONT = "Inter";
