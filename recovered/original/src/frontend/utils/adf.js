/**
 * extractTextFromADF
 * Jira REST API v3 returns the description as Atlassian Document Format (ADF).
 * This helper recursively extracts all plain-text content from the ADF tree
 * so we can send it to OpenAI as a simple string.
 */
export const extractTextFromADF = (node) => {
  if (node.type === "text") {
    return node.text || "";
  }
  if (node.content && Array.isArray(node.content)) {
    return node.content.map(extractTextFromADF).join("");
  }
  return "";
};
