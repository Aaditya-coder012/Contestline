// Verified curated competitive programming catalog (canonical URLs only, zero fabricated links).
const VERIFIED_PROBLEM_CATALOG = [
  { name: 'Two Sum', platform: 'leetcode', difficulty: 'Easy', topics: ['Arrays', 'Hashing'], url: 'https://leetcode.com/problems/two-sum/' },
  { name: 'Maximum Subarray', platform: 'leetcode', difficulty: 'Medium', topics: ['Arrays', 'Dynamic Programming'], url: 'https://leetcode.com/problems/maximum-subarray/' },
  { name: 'Longest Substring Without Repeating Characters', platform: 'leetcode', difficulty: 'Medium', topics: ['Strings', 'Sliding Window', 'Hashing'], url: 'https://leetcode.com/problems/longest-substring-without-repeating-characters/' },
  { name: 'Merge Intervals', platform: 'leetcode', difficulty: 'Medium', topics: ['Arrays', 'Sorting'], url: 'https://leetcode.com/problems/merge-intervals/' },
  { name: 'Koko Eating Bananas', platform: 'leetcode', difficulty: 'Medium', topics: ['Binary Search'], url: 'https://leetcode.com/problems/koko-eating-bananas/' },
  { name: 'Split Array Largest Sum', platform: 'leetcode', difficulty: 'Hard', topics: ['Binary Search', 'Dynamic Programming'], url: 'https://leetcode.com/problems/split-array-largest-sum/' },
  { name: 'Container With Most Water', platform: 'leetcode', difficulty: 'Medium', topics: ['Two Pointers', 'Greedy'], url: 'https://leetcode.com/problems/container-with-most-water/' },
  { name: 'Minimum Window Substring', platform: 'leetcode', difficulty: 'Hard', topics: ['Strings', 'Sliding Window', 'Hashing'], url: 'https://leetcode.com/problems/minimum-window-substring/' },
  { name: 'Subarray Sum Equals K', platform: 'leetcode', difficulty: 'Medium', topics: ['Prefix Sum', 'Hashing'], url: 'https://leetcode.com/problems/subarray-sum-equals-k/' },
  { name: 'Single Number II', platform: 'leetcode', difficulty: 'Medium', topics: ['Bit Manipulation'], url: 'https://leetcode.com/problems/single-number-ii/' },
  { name: 'Pow(x, n)', platform: 'leetcode', difficulty: 'Medium', topics: ['Mathematics', 'Recursion & Backtracking'], url: 'https://leetcode.com/problems/powx-n/' },
  { name: 'Count Primes', platform: 'leetcode', difficulty: 'Medium', topics: ['Number Theory', 'Mathematics'], url: 'https://leetcode.com/problems/count-primes/' },
  { name: 'Reverse Nodes in k-Group', platform: 'leetcode', difficulty: 'Hard', topics: ['Linked List'], url: 'https://leetcode.com/problems/reverse-nodes-in-k-group/' },
  { name: 'Largest Rectangle in Histogram', platform: 'leetcode', difficulty: 'Hard', topics: ['Stack'], url: 'https://leetcode.com/problems/largest-rectangle-in-histogram/' },
  { name: 'Sliding Window Maximum', platform: 'leetcode', difficulty: 'Hard', topics: ['Queue', 'Sliding Window'], url: 'https://leetcode.com/problems/sliding-window-maximum/' },
  { name: 'Kth Largest Element in an Array', platform: 'leetcode', difficulty: 'Medium', topics: ['Heap / Priority Queue', 'Sorting'], url: 'https://leetcode.com/problems/kth-largest-element-in-an-array/' },
  { name: 'Binary Tree Maximum Path Sum', platform: 'leetcode', difficulty: 'Hard', topics: ['Trees', 'DFS'], url: 'https://leetcode.com/problems/binary-tree-maximum-path-sum/' },
  { name: 'Validate Binary Search Tree', platform: 'leetcode', difficulty: 'Medium', topics: ['Binary Search Tree', 'DFS'], url: 'https://leetcode.com/problems/validate-binary-search-tree/' },
  { name: 'Implement Trie (Prefix Tree)', platform: 'leetcode', difficulty: 'Medium', topics: ['Trie', 'Strings'], url: 'https://leetcode.com/problems/implement-trie-prefix-tree/' },
  { name: 'Range Sum Query - Mutable', platform: 'leetcode', difficulty: 'Medium', topics: ['Segment Tree', 'Fenwick Tree'], url: 'https://leetcode.com/problems/range-sum-query-mutable/' },
  { name: 'Count of Smaller Numbers After Self', platform: 'leetcode', difficulty: 'Hard', topics: ['Fenwick Tree', 'Segment Tree', 'Sorting'], url: 'https://leetcode.com/problems/count-of-smaller-numbers-after-self/' },
  { name: 'Redundant Connection', platform: 'leetcode', difficulty: 'Medium', topics: ['Disjoint Set Union', 'Graphs'], url: 'https://leetcode.com/problems/redundant-connection/' },
  { name: 'Accounts Merge', platform: 'leetcode', difficulty: 'Medium', topics: ['Disjoint Set Union', 'DFS'], url: 'https://leetcode.com/problems/accounts-merge/' },
  { name: 'Jump Game II', platform: 'leetcode', difficulty: 'Medium', topics: ['Greedy', 'Arrays'], url: 'https://leetcode.com/problems/jump-game-ii/' },
  { name: 'Subsets II', platform: 'leetcode', difficulty: 'Medium', topics: ['Recursion & Backtracking'], url: 'https://leetcode.com/problems/subsets-ii/' },
  { name: 'N-Queens', platform: 'leetcode', difficulty: 'Hard', topics: ['Recursion & Backtracking'], url: 'https://leetcode.com/problems/n-queens/' },
  { name: 'House Robber', platform: 'leetcode', difficulty: 'Medium', topics: ['Dynamic Programming'], url: 'https://leetcode.com/problems/house-robber/' },
  { name: 'Longest Increasing Subsequence', platform: 'leetcode', difficulty: 'Medium', topics: ['Dynamic Programming', 'Binary Search'], url: 'https://leetcode.com/problems/longest-increasing-subsequence/' },
  { name: 'Edit Distance', platform: 'leetcode', difficulty: 'Medium', topics: ['Dynamic Programming', 'Strings'], url: 'https://leetcode.com/problems/edit-distance/' },
  { name: 'Number of Islands', platform: 'leetcode', difficulty: 'Medium', topics: ['Graphs', 'BFS', 'DFS'], url: 'https://leetcode.com/problems/number-of-islands/' },
  { name: 'Course Schedule II', platform: 'leetcode', difficulty: 'Medium', topics: ['Topological Sorting', 'Graphs', 'BFS'], url: 'https://leetcode.com/problems/course-schedule-ii/' },
  { name: 'Network Delay Time', platform: 'leetcode', difficulty: 'Medium', topics: ['Shortest Path', 'Graphs', 'Heap / Priority Queue'], url: 'https://leetcode.com/problems/network-delay-time/' },
  { name: 'Min Cost to Connect All Points', platform: 'leetcode', difficulty: 'Medium', topics: ['Minimum Spanning Tree', 'Disjoint Set Union'], url: 'https://leetcode.com/problems/min-cost-to-connect-all-points/' },
  { name: 'Kth Ancestor of a Tree Node', platform: 'leetcode', difficulty: 'Hard', topics: ['LCA & Binary Lifting', 'Trees'], url: 'https://leetcode.com/problems/kth-ancestor-of-a-tree-node/' },
  { name: 'Find the Index of the First Occurrence in a String', platform: 'leetcode', difficulty: 'Easy', topics: ['String Matching (KMP / Z)', 'Strings'], url: 'https://leetcode.com/problems/find-the-index-of-the-first-occurrence-in-a-string/' },
  { name: 'Shortest Path Visiting All Nodes', platform: 'leetcode', difficulty: 'Hard', topics: ['Bitmask DP', 'BFS', 'Graphs'], url: 'https://leetcode.com/problems/shortest-path-visiting-all-nodes/' },
  { name: 'Numbers At Most N Given Digit Set', platform: 'leetcode', difficulty: 'Hard', topics: ['Digit DP', 'Dynamic Programming'], url: 'https://leetcode.com/problems/numbers-at-most-n-given-digit-set/' },
  { name: 'Unique Paths', platform: 'leetcode', difficulty: 'Medium', topics: ['Combinatorics', 'Dynamic Programming'], url: 'https://leetcode.com/problems/unique-paths/' },
  { name: 'Fair Division', platform: 'codeforces', difficulty: 'Easy', topics: ['Dynamic Programming', 'Greedy'], url: 'https://codeforces.com/problemset/problem/1472/B' },
  { name: 'Cellular Network', platform: 'codeforces', difficulty: 'Medium', topics: ['Binary Search', 'Two Pointers'], url: 'https://codeforces.com/problemset/problem/702/C' },
  { name: 'Dijkstra?', platform: 'codeforces', difficulty: 'Hard', topics: ['Shortest Path', 'Graphs'], url: 'https://codeforces.com/problemset/problem/20/C' },
  { name: 'Xenia and Bit Operations', platform: 'codeforces', difficulty: 'Medium', topics: ['Segment Tree', 'Bit Manipulation'], url: 'https://codeforces.com/problemset/problem/339/D' },
  { name: 'Roads not only in Berland', platform: 'codeforces', difficulty: 'Hard', topics: ['Disjoint Set Union', 'Trees'], url: 'https://codeforces.com/problemset/problem/25/D' },
  { name: 'Fox And Names', platform: 'codeforces', difficulty: 'Medium', topics: ['Topological Sorting', 'Graphs'], url: 'https://codeforces.com/problemset/problem/510/C' },
  { name: 'Prefixes and Suffixes', platform: 'codeforces', difficulty: 'Hard', topics: ['String Matching (KMP / Z)', 'Strings'], url: 'https://codeforces.com/problemset/problem/432/D' },
  { name: 'A and B and Lecture Rooms', platform: 'codeforces', difficulty: 'Hard', topics: ['LCA & Binary Lifting', 'Trees'], url: 'https://codeforces.com/problemset/problem/519/E' },
];

function recommendProblems({ topics = [], solvedProblemNames = new Set(), comfortableDifficulty = null, limit = 6 }) {
  const priorityRank = { 'High Priority': 0, 'Medium Priority': 1, Maintenance: 3, Explore: 2 };
  const targetTopics = [...topics]
    .filter((t) => ['High Priority', 'Medium Priority', 'Explore'].includes(t.priority) || ['Weak', 'Needs Improvement', 'Not Practiced'].includes(t.classification))
    .sort((a, b) => (priorityRank[a.priority] ?? 9) - (priorityRank[b.priority] ?? 9) || (a.successRate ?? 100) - (b.successRate ?? 100));

  const picked = [];
  const usedUrls = new Set();

  for (const topicRow of targetTopics) {
    if (picked.length >= limit) break;
    const candidates = VERIFIED_PROBLEM_CATALOG.filter((p) => {
      if (usedUrls.has(p.url)) return false;
      if (!p.topics.includes(topicRow.topic)) return false;
      return true;
    });

    const unsolvedFirst = candidates.filter((p) => !solvedProblemNames.has(p.name.toLowerCase()));
    const pool = unsolvedFirst.length ? unsolvedFirst : candidates;
    if (!pool.length) continue;

    // Choose next step difficulty matching user's comfort tier
    const preferredTier =
      topicRow.classification === 'Weak' || topicRow.classification === 'Not Practiced'
        ? 'Medium'
        : comfortableDifficulty === 'Hard'
          ? 'Hard'
          : 'Medium';

    const match = pool.find((p) => p.difficulty === preferredTier) || pool[0];
    const isRevision = solvedProblemNames.has(match.name.toLowerCase());
    usedUrls.add(match.url);

    const reason = isRevision
      ? `Targeted revision in ${topicRow.topic} (${topicRow.classification}) to reinforce speed and edge cases.`
      : topicRow.classification === 'Not Practiced'
        ? `Introductory problem to start practicing ${topicRow.topic} (${topicRow.category}).`
        : `Targets ${topicRow.topic} weakness (${topicRow.successRate ?? 'N/A'}% current accuracy across ${topicRow.problemsAttempted} attempts).`;

    picked.push({
      ...match,
      isRevision,
      targetTopic: topicRow.topic,
      priority: topicRow.priority,
      reason,
    });
  }

  return picked;
}

module.exports = {
  VERIFIED_PROBLEM_CATALOG,
  recommendProblems,
};
