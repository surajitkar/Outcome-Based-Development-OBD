import { execSync } from 'node:child_process';

/**
 * Detects the GitHub owner/repo from git remote origin.
 * Returns "owner/repo" or null if not a GitHub repo.
 */
export function detectGitHubRepo() {
  try {
    const remote = execSync('git remote get-url origin', {
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
    }).trim();
    // Matches both:
    //   https://github.com/owner/repo.git
    //   git@github.com:owner/repo.git
    const match = remote.match(/github\.com[:/]([^/]+\/[^/]+?)(?:\.git)?$/);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

/** Returns the GitHub MCP server config block. */
export function githubMcpConfig() {
  return {
    command: 'npx',
    args: ['-y', '@modelcontextprotocol/server-github'],
    env: {
      GITHUB_PERSONAL_ACCESS_TOKEN: '${GITHUB_PERSONAL_ACCESS_TOKEN}',
    },
  };
}
