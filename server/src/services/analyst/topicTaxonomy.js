const TOPIC_DEFINITIONS = Object.freeze([
  // Fundamentals
  { name: 'Arrays', category: 'Fundamentals' },
  { name: 'Strings', category: 'Fundamentals' },
  { name: 'Sorting', category: 'Fundamentals' },
  { name: 'Binary Search', category: 'Fundamentals' },
  { name: 'Hashing', category: 'Fundamentals' },
  { name: 'Two Pointers', category: 'Fundamentals' },
  { name: 'Sliding Window', category: 'Fundamentals' },
  { name: 'Prefix Sum', category: 'Fundamentals' },
  { name: 'Bit Manipulation', category: 'Fundamentals' },
  { name: 'Mathematics', category: 'Fundamentals' },
  { name: 'Number Theory', category: 'Fundamentals' },

  // Data Structures
  { name: 'Linked List', category: 'Data Structures' },
  { name: 'Stack', category: 'Data Structures' },
  { name: 'Queue', category: 'Data Structures' },
  { name: 'Heap / Priority Queue', category: 'Data Structures' },
  { name: 'Trees', category: 'Data Structures' },
  { name: 'Binary Search Tree', category: 'Data Structures' },
  { name: 'Trie', category: 'Data Structures' },
  { name: 'Segment Tree', category: 'Data Structures' },
  { name: 'Fenwick Tree', category: 'Data Structures' },
  { name: 'Disjoint Set Union', category: 'Data Structures' },

  // Algorithms
  { name: 'Greedy', category: 'Algorithms' },
  { name: 'Recursion & Backtracking', category: 'Algorithms' },
  { name: 'Dynamic Programming', category: 'Algorithms' },
  { name: 'Graphs', category: 'Algorithms' },
  { name: 'BFS', category: 'Algorithms' },
  { name: 'DFS', category: 'Algorithms' },
  { name: 'Topological Sorting', category: 'Algorithms' },
  { name: 'Shortest Path', category: 'Algorithms' },
  { name: 'Minimum Spanning Tree', category: 'Algorithms' },

  // Advanced Topics
  { name: 'LCA & Binary Lifting', category: 'Advanced Topics' },
  { name: 'String Matching (KMP / Z)', category: 'Advanced Topics' },
  { name: 'Bitmask DP', category: 'Advanced Topics' },
  { name: 'Digit DP', category: 'Advanced Topics' },
  { name: 'Combinatorics', category: 'Advanced Topics' },
]);

const CANONICAL_TOPICS = Object.freeze(TOPIC_DEFINITIONS.map((t) => t.name));

const TOPIC_CATEGORY_MAP = Object.freeze(
  TOPIC_DEFINITIONS.reduce((acc, item) => {
    acc[item.name] = item.category;
    return acc;
  }, {})
);

// Maps platform/legacy tags to one or more canonical topics
const TOPIC_MULTI_MAP = new Map([
  // Fundamentals
  ['arrays', ['Arrays']],
  ['array', ['Arrays']],
  ['matrix', ['Arrays']],
  ['arrays and strings', ['Arrays', 'Strings']],
  ['strings', ['Strings']],
  ['string', ['Strings']],
  ['palindromes', ['Strings']],
  ['sorting', ['Sorting']],
  ['sortings', ['Sorting']],
  ['counting sort', ['Sorting']],
  ['merge sort', ['Sorting']],
  ['bucket sort', ['Sorting']],
  ['searching', ['Binary Search']],
  ['binary search', ['Binary Search']],
  ['binary search on answer', ['Binary Search']],
  ['ternary search', ['Binary Search']],
  ['hashing', ['Hashing']],
  ['hash table', ['Hashing']],
  ['hash map', ['Hashing']],
  ['hashmap', ['Hashing']],
  ['set', ['Hashing']],
  ['hashes', ['Hashing']],
  ['rolling hash', ['Hashing']],
  ['hash function', ['Hashing']],
  ['two pointers', ['Two Pointers']],
  ['sliding window', ['Sliding Window']],
  ['prefix sum', ['Prefix Sum']],
  ['difference array', ['Prefix Sum']],
  ['bit manipulation', ['Bit Manipulation']],
  ['bitmasks', ['Bit Manipulation']],
  ['bitmask', ['Bit Manipulation']],
  ['mathematics', ['Mathematics']],
  ['math', ['Mathematics']],
  ['probabilities', ['Mathematics']],
  ['geometry', ['Mathematics']],
  ['game theory', ['Mathematics']],
  ['games', ['Mathematics']],
  ['counting', ['Mathematics']],
  ['number theory', ['Number Theory']],
  ['chinese remainder theorem', ['Number Theory']],

  // Data Structures
  ['linked list', ['Linked List']],
  ['doubly linked list', ['Linked List']],
  ['stack', ['Stack']],
  ['monotonic stack', ['Stack']],
  ['stack and queue', ['Stack', 'Queue']],
  ['queue', ['Queue']],
  ['monotonic queue', ['Queue']],
  ['deque', ['Queue']],
  ['heap', ['Heap / Priority Queue']],
  ['priority queue', ['Heap / Priority Queue']],
  ['heap / priority queue', ['Heap / Priority Queue']],
  ['heap (priority queue)', ['Heap / Priority Queue']],
  ['trees', ['Trees']],
  ['tree', ['Trees']],
  ['binary tree', ['Trees']],
  ['trees and bst', ['Trees', 'Binary Search Tree']],
  ['binary search tree', ['Binary Search Tree']],
  ['bst', ['Binary Search Tree']],
  ['trie', ['Trie']],
  ['tries', ['Trie']],
  ['segment tree', ['Segment Tree']],
  ['segment trees', ['Segment Tree']],
  ['data structures', ['Segment Tree']],
  ['fenwick tree', ['Fenwick Tree']],
  ['binary indexed tree', ['Fenwick Tree']],
  ['disjoint set union', ['Disjoint Set Union']],
  ['dsu', ['Disjoint Set Union']],
  ['union find', ['Disjoint Set Union']],

  // Algorithms
  ['greedy', ['Greedy']],
  ['recursion & backtracking', ['Recursion & Backtracking']],
  ['recursion and backtracking', ['Recursion & Backtracking']],
  ['recursion', ['Recursion & Backtracking']],
  ['backtracking', ['Recursion & Backtracking']],
  ['divide and conquer', ['Recursion & Backtracking']],
  ['dynamic programming', ['Dynamic Programming']],
  ['dp', ['Dynamic Programming']],
  ['memoization', ['Dynamic Programming']],
  ['graphs', ['Graphs']],
  ['graph', ['Graphs']],
  ['bfs & dfs', ['BFS', 'DFS']],
  ['bfs and dfs', ['BFS', 'DFS']],
  ['bfs', ['BFS']],
  ['breadth first search', ['BFS']],
  ['dfs', ['DFS']],
  ['depth first search', ['DFS']],
  ['dfs and similar', ['DFS']],
  ['topological sort', ['Topological Sorting']],
  ['topological sorting', ['Topological Sorting']],
  ['shortest path', ['Shortest Path']],
  ['shortest paths', ['Shortest Path']],
  ['dijkstra', ['Shortest Path']],
  ['minimum spanning tree', ['Minimum Spanning Tree']],
  ['mst', ['Minimum Spanning Tree']],
  ['advanced graph algorithms', ['Shortest Path', 'Minimum Spanning Tree']],
  ['strongly connected components', ['Graphs', 'DFS']],
  ['biconnected component', ['Graphs', 'DFS']],
  ['flows', ['Graphs']],
  ['graph matchings', ['Graphs']],
  ['2-sat', ['Graphs']],

  // Advanced Topics
  ['lca', ['LCA & Binary Lifting']],
  ['binary lifting', ['LCA & Binary Lifting']],
  ['lca & binary lifting', ['LCA & Binary Lifting']],
  ['kmp', ['String Matching (KMP / Z)']],
  ['z algorithm', ['String Matching (KMP / Z)']],
  ['string matching', ['String Matching (KMP / Z)']],
  ['string matching (kmp / z)', ['String Matching (KMP / Z)']],
  ['string suffix structures', ['String Matching (KMP / Z)']],
  ['bitmask dp', ['Bitmask DP', 'Dynamic Programming']],
  ['digit dp', ['Digit DP', 'Dynamic Programming']],
  ['combinatorics', ['Combinatorics']],
]);

function normalizeTag(tag) {
  const list = normalizeTagToList(tag);
  return list[0] || null;
}

function normalizeTagToList(tag) {
  if (!tag || typeof tag !== 'string') return [];
  const cleaned = tag.trim().toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');
  return TOPIC_MULTI_MAP.get(cleaned) || [];
}

function mapTagsToCanonicalTopics(tags = []) {
  if (!Array.isArray(tags)) return [];
  const seen = new Set();
  for (const raw of tags) {
    for (const mapped of normalizeTagToList(raw)) {
      seen.add(mapped);
    }
  }
  return [...seen];
}

module.exports = {
  TOPIC_DEFINITIONS,
  CANONICAL_TOPICS,
  TOPIC_CATEGORY_MAP,
  normalizeTag,
  normalizeTagToList,
  mapTagsToCanonicalTopics,
};
