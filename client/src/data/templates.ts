import type { Language, SourceFile, TestCase } from "@/types";

export interface CodeTemplate {
  id: string;
  language: Language;
  title: string;
  category: string;
  description: string;
  files: SourceFile[];
  stdin?: string;
  testCases?: TestCase[];
}

export const LANGUAGE_META: Record<
  Language,
  { label: string; short: string; defaultFile: string; extension: string; color: string }
> = {
  cpp: { label: "C++", short: "C++", defaultFile: "main.cpp", extension: ".cpp", color: "#3b82f6" },
  c: { label: "C", short: "C", defaultFile: "main.c", extension: ".c", color: "#10b981" },
  python: { label: "Python", short: "PY", defaultFile: "main.py", extension: ".py", color: "#f59e0b" },
  java: { label: "Java", short: "JAVA", defaultFile: "Main.java", extension: ".java", color: "#ef4444" },
};

export const TEMPLATES: CodeTemplate[] = [
  // C++
  {
    id: "cpp-hello",
    language: "cpp",
    title: "Hello World",
    category: "Starter",
    description: "Clean C++ entry point with std::cout and vector iteration.",
    files: [
      {
        name: "main.cpp",
        content: `#include <iostream>
#include <string>
#include <vector>

int main() {
    std::string target = "CodeForge";
    std::cout << "Hello, " << target << "!" << std::endl;

    std::vector<int> nums = {1, 2, 3, 4, 5};
    int sum = 0;
    for (int n : nums) sum += n;
    std::cout << "Sum of 1..5 = " << sum << std::endl;
    return 0;
}
`,
      },
    ],
  },
  {
    id: "cpp-cp-io",
    language: "cpp",
    title: "Two Sum / Fast I/O",
    category: "Algorithms",
    description: "Competitive programming template reading array from stdin.",
    stdin: "5 9\n2 7 11 15 3\n",
    testCases: [
      { id: "tc-1", name: "Sample 1", stdin: "4 9\n2 7 11 15\n", expectedOutput: "0 1" },
      { id: "tc-2", name: "Sample 2", stdin: "3 6\n3 2 4\n", expectedOutput: "1 2" },
      { id: "tc-3", name: "No Pair", stdin: "3 100\n1 2 3\n", expectedOutput: "-1" },
    ],
    files: [
      {
        name: "main.cpp",
        content: `#include <iostream>
#include <unordered_map>
#include <vector>

int main() {
    std::ios::sync_with_stdio(false);
    std::cin.tie(nullptr);

    int n, target;
    if (!(std::cin >> n >> target)) return 0;

    std::vector<int> nums(n);
    for (int i = 0; i < n; ++i) std::cin >> nums[i];

    std::unordered_map<int, int> seen;
    for (int i = 0; i < n; ++i) {
        int need = target - nums[i];
        auto it = seen.find(need);
        if (it != seen.end()) {
            std::cout << it->second << " " << i << "\\n";
            return 0;
        }
        seen[nums[i]] = i;
    }

    std::cout << -1 << "\\n";
    return 0;
}
`,
      },
    ],
  },
  {
    id: "cpp-multifile",
    language: "cpp",
    title: "Multi-File Project",
    category: "Architecture",
    description: "Separate header, implementation, and main.cpp compiled together.",
    files: [
      {
        name: "main.cpp",
        content: `#include <iostream>
#include "math_utils.hpp"

int main() {
    std::cout << "gcd(48, 18) = " << gcd(48, 18) << std::endl;
    std::cout << "isPrime(29) = " << (isPrime(29) ? "true" : "false") << std::endl;
    std::cout << "fib(10)     = " << fibonacci(10) << std::endl;
    return 0;
}
`,
      },
      {
        name: "math_utils.hpp",
        content: `#ifndef MATH_UTILS_HPP
#define MATH_UTILS_HPP

int gcd(int a, int b);
bool isPrime(int n);
long long fibonacci(int n);

#endif
`,
      },
      {
        name: "math_utils.cpp",
        content: `#include "math_utils.hpp"

int gcd(int a, int b) {
    while (b != 0) {
        int t = a % b;
        a = b;
        b = t;
    }
    return a < 0 ? -a : a;
}

bool isPrime(int n) {
    if (n < 2) return false;
    for (int i = 2; i * i <= n; ++i) {
        if (n % i == 0) return false;
    }
    return true;
}

long long fibonacci(int n) {
    if (n <= 1) return n;
    long long a = 0, b = 1;
    for (int i = 2; i <= n; ++i) {
        long long c = a + b;
        a = b;
        b = c;
    }
    return b;
}
`,
      },
    ],
  },
  {
    id: "cpp-bfs",
    language: "cpp",
    title: "Graph BFS Shortest Path",
    category: "Data Structures",
    description: "Breadth-first search shortest path distances on an unweighted graph.",
    stdin: "5 4\n0 1\n1 2\n0 3\n3 4\n",
    files: [
      {
        name: "main.cpp",
        content: `#include <iostream>
#include <queue>
#include <vector>

int main() {
    int n, m;
    if (!(std::cin >> n >> m)) return 0;

    std::vector<std::vector<int>> adj(n);
    for (int i = 0; i < m; ++i) {
        int u, v;
        std::cin >> u >> v;
        adj[u].push_back(v);
        adj[v].push_back(u);
    }

    std::vector<int> dist(n, -1);
    std::queue<int> q;
    dist[0] = 0;
    q.push(0);

    while (!q.empty()) {
        int u = q.front();
        q.pop();
        for (int v : adj[u]) {
            if (dist[v] == -1) {
                dist[v] = dist[u] + 1;
                q.push(v);
            }
        }
    }

    for (int i = 0; i < n; ++i) {
        std::cout << "dist[0 -> " << i << "] = " << dist[i] << "\\n";
    }
    return 0;
}
`,
      },
    ],
  },

  // C
  {
    id: "c-hello",
    language: "c",
    title: "Hello World (C)",
    category: "Starter",
    description: "Standard C program with stdio and a simple loop.",
    files: [
      {
        name: "main.c",
        content: `#include <stdio.h>

int main(void) {
    printf("Hello from C!\\n");
    for (int i = 1; i <= 5; i++) {
        printf("Square of %d = %d\\n", i, i * i);
    }
    return 0;
}
`,
      },
    ],
  },
  {
    id: "c-pointers",
    language: "c",
    title: "Pointers & qsort",
    category: "Core C",
    description: "Dynamic memory allocation and sorting with stdlib qsort.",
    files: [
      {
        name: "main.c",
        content: `#include <stdio.h>
#include <stdlib.h>

int cmp_int(const void *a, const void *b) {
    return (*(const int *)a) - (*(const int *)b);
}

int main(void) {
    int arr[] = {42, 7, 19, 3, 25, 11};
    size_t n = sizeof(arr) / sizeof(arr[0]);

    qsort(arr, n, sizeof(int), cmp_int);

    printf("Sorted: ");
    for (size_t i = 0; i < n; i++) {
        printf("%d%s", arr[i], i + 1 < n ? ", " : "\\n");
    }
    return 0;
}
`,
      },
    ],
  },
  {
    id: "c-linkedlist",
    language: "c",
    title: "Linked List",
    category: "Data Structures",
    description: "Singly linked list insertion, traversal, and safe memory cleanup.",
    files: [
      {
        name: "main.c",
        content: `#include <stdio.h>
#include <stdlib.h>

typedef struct Node {
    int value;
    struct Node *next;
} Node;

Node *push_front(Node *head, int value) {
    Node *node = (Node *)malloc(sizeof(Node));
    if (!node) return head;
    node->value = value;
    node->next = head;
    return node;
}

int main(void) {
    Node *head = NULL;
    for (int i = 1; i <= 5; i++) {
        head = push_front(head, i * 10);
    }

    for (Node *cur = head; cur != NULL; cur = cur->next) {
        printf("%d -> ", cur->value);
    }
    printf("NULL\\n");

    while (head) {
        Node *tmp = head->next;
        free(head);
        head = tmp;
    }
    return 0;
}
`,
      },
    ],
  },

  // Python
  {
    id: "py-hello",
    language: "python",
    title: "Hello World (Python)",
    category: "Starter",
    description: "Clean Python 3 script using list comprehension and f-strings.",
    files: [
      {
        name: "main.py",
        content: `def greet(name: str) -> str:
    return f"Hello from Python, {name}!"

if __name__ == "__main__":
    print(greet("CodeForge"))
    squares = [x * x for x in range(1, 6)]
    print("Squares:", squares)
`,
      },
    ],
  },
  {
    id: "py-dp",
    language: "python",
    title: "Fibonacci + LRU Cache",
    category: "Algorithms",
    description: "Top-down dynamic programming with functools.lru_cache.",
    stdin: "12\n",
    testCases: [
      { id: "py-1", name: "n = 10", stdin: "10\n", expectedOutput: "55" },
      { id: "py-2", name: "n = 15", stdin: "15\n", expectedOutput: "610" },
    ],
    files: [
      {
        name: "main.py",
        content: `from functools import lru_cache
import sys

@lru_cache(maxsize=None)
def fib(n: int) -> int:
    if n <= 1:
        return n
    return fib(n - 1) + fib(n - 2)

data = sys.stdin.read().strip()
n = int(data) if data else 10
print(fib(n))
`,
      },
    ],
  },

  // Java
  {
    id: "java-hello",
    language: "java",
    title: "Hello World (Java)",
    category: "Starter",
    description: "Simple Java program using streams and formatting.",
    files: [
      {
        name: "Main.java",
        content: `import java.util.List;

public class Main {
    public static void main(String[] args) {
        System.out.println("Hello from Java!");
        List<Integer> nums = List.of(1, 2, 3, 4, 5);
        int sum = nums.stream().mapToInt(Integer::intValue).sum();
        System.out.println("Sum = " + sum);
    }
}
`,
      },
    ],
  },
  {
    id: "java-scanner",
    language: "java",
    title: "Reverse Words (Stdin)",
    category: "Strings",
    description: "Reads a sentence from stdin and prints the words reversed.",
    stdin: "CodeForge makes compiling fun\n",
    testCases: [
      {
        id: "java-1",
        name: "Sample 1",
        stdin: "hello world\n",
        expectedOutput: "world hello",
      },
    ],
    files: [
      {
        name: "Main.java",
        content: `import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        if (!sc.hasNextLine()) return;
        String[] words = sc.nextLine().trim().split("\\\\s+");
        StringBuilder sb = new StringBuilder();
        for (int i = words.length - 1; i >= 0; i--) {
            if (sb.length() > 0) sb.append(' ');
            sb.append(words[i]);
        }
        System.out.println(sb);
    }
}
`,
      },
    ],
  },
];

export function defaultTemplateFor(language: Language): CodeTemplate {
  return TEMPLATES.find((t) => t.language === language) ?? TEMPLATES[0];
}
