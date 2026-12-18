import api, { route } from '@forge/api';
import { extractTextFromADF } from './adf.js';

// Read as the user, so the app sees only what the user may see. The first call asks the user
// for consent: that error has to reach the Forge runtime, see respond() in index.js.
export async function readIssue(issueId) {
  const response = await api.asUser().requestJira(route`/rest/api/3/issue/${issueId}?fields=summary,description`);
  if (!response.ok) {
    throw new Error(`Could not read the issue: Jira returned HTTP ${response.status}.`);
  }
  const issue = await response.json();
  return { summary: issue.fields?.summary ?? '', description: extractTextFromADF(issue.fields?.description) };
}
