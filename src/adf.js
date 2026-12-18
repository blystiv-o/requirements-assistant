/**
 * extractTextFromADF
 * Jira REST API v3 returns the description as Atlassian Document Format (ADF).
 * This helper converts the ADF tree to plain text for OpenAI, keeping line
 * breaks between blocks and numbering of ordered lists, so references like
 * "1.4" in the requirements survive the conversion.
 */
const BLOCK_TYPES = new Set(["paragraph", "heading", "blockquote", "codeBlock", "panel", "table", "expand"]);

export const extractTextFromADF = (adf) => render(adf, 0).replace(/\n{3,}/g, "\n\n").trim();

const render = (node, depth) => {
  if (!node) return "";
  if (Array.isArray(node)) return node.map((child) => render(child, depth)).join("");

  switch (node.type) {
    case "text":
      return node.text || "";
    case "hardBreak":
      return "\n";
    case "mention":
    case "emoji":
      return node.attrs?.text || node.attrs?.shortName || "";
    case "inlineCard":
    case "blockCard":
      return node.attrs?.url || "";
    case "rule":
      return "---\n";
    case "bulletList":
      return renderList(node, depth, () => "- ");
    case "orderedList": {
      const start = node.attrs?.order ?? 1;
      return renderList(node, depth, (index) => `${start + index}. `);
    }
    case "tableRow":
      return `${(node.content || []).map((cell) => render(cell.content, depth).trim()).join(" | ")}\n`;
    default: {
      const inner = render(node.content, depth);
      return BLOCK_TYPES.has(node.type) ? `${inner}\n` : inner;
    }
  }
};

const renderList = (node, depth, marker) => {
  const indent = "  ".repeat(depth);
  return (node.content || [])
    .map((item, index) => `${indent}${marker(index)}${render(item.content, depth + 1).trim()}\n`)
    .join("");
};
