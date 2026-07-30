const ALLOWED_TAGS = new Set([
  "a",
  "blockquote",
  "br",
  "code",
  "div",
  "em",
  "h2",
  "h3",
  "h4",
  "li",
  "ol",
  "p",
  "pre",
  "span",
  "strong",
  "ul",
]);

const ALLOWED_ATTRIBUTES: Record<string, Set<string>> = {
  a: new Set(["href", "title", "target", "rel"]),
};

const SAFE_URL_PROTOCOLS = new Set(["http:", "https:", "mailto:"]);

export function sanitizeHtml(html: string): string {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return "";
  }

  const template = document.createElement("template");
  template.innerHTML = html;

  const sanitizeNode = (node: Node): void => {
    if (node.nodeType === Node.COMMENT_NODE) {
      node.parentNode?.removeChild(node);
      return;
    }

    if (node.nodeType !== Node.ELEMENT_NODE) {
      return;
    }

    const element = node as Element;
    const tagName = element.tagName.toLowerCase();

    if (!ALLOWED_TAGS.has(tagName)) {
      const text = document.createTextNode(element.textContent ?? "");
      element.parentNode?.replaceChild(text, element);
      return;
    }

    for (const attribute of Array.from(element.attributes)) {
      const allowed = ALLOWED_ATTRIBUTES[tagName]?.has(attribute.name) ?? false;
      if (!allowed) {
        element.removeAttribute(attribute.name);
      }
    }

    if (tagName === "a") {
      const href = element.getAttribute("href");
      if (href) {
        try {
          const url = new URL(href, window.location.origin);
          if (!SAFE_URL_PROTOCOLS.has(url.protocol)) {
            element.removeAttribute("href");
          }
        } catch {
          element.removeAttribute("href");
        }
      }

      element.setAttribute("rel", "noopener noreferrer");
      if (element.getAttribute("target") === "_blank") {
        element.setAttribute("rel", "noopener noreferrer");
      }
    }

    for (const child of Array.from(element.childNodes)) {
      sanitizeNode(child);
    }
  };

  for (const child of Array.from(template.content.childNodes)) {
    sanitizeNode(child);
  }

  return template.innerHTML;
}
