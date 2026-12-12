import type { Sample } from './samples';

// Mẫu dùng con trỏ và STL: bản ghi lấy từ GDB thật (backend/export_gdb_traces.ts), vì bộ phân tích
// cú pháp của export_demo_traces.ts chỉ hiểu một phần C++.
export const GDB_SAMPLES: Sample[] = [
  {
    id: 'linked-list',
    name: 'Danh sách liên kết',
    description: 'Thêm nút vào cuối rồi đảo ngược danh sách liên kết đơn',
    code: `#include <iostream>
using namespace std;

struct Node {
    int data;
    Node* next;
};

int main() {
    int n = 0;
    cin >> n;
    Node* head = nullptr;
    Node* tail = nullptr;
    for (int i = 0; i < n; i++) {
        Node* node = new Node();
        cin >> node->data;
        if (head == nullptr) {
            head = node;
        } else {
            tail->next = node;
        }
        tail = node;
    }
    Node* prev = nullptr;
    Node* cur = head;
    while (cur != nullptr) {
        Node* after = cur->next;
        cur->next = prev;
        prev = cur;
        cur = after;
    }
    head = prev;
    for (Node* p = head; p != nullptr; p = p->next) {
        cout << p->data << " ";
    }
    cout << endl;
    return 0;
}`,
    stdin: '4\n10 20 30 40',
    suggestedRoles: {},
  },
  {
    id: 'graph-bfs',
    name: 'Đồ thị: duyệt BFS',
    description: 'Duyệt đồ thị theo chiều rộng bằng hàng đợi',
    code: `#include <iostream>
#include <queue>
#include <vector>
using namespace std;

int main() {
    int n = 0, m = 0;
    cin >> n >> m;
    vector<vector<int>> adj(n);
    for (int i = 0; i < m; i++) {
        int a = 0, b = 0;
        cin >> a >> b;
        adj[a].push_back(b);
        adj[b].push_back(a);
    }
    vector<int> dist(n, -1);
    queue<int> q;
    dist[0] = 0;
    q.push(0);
    while (!q.empty()) {
        int u = q.front();
        q.pop();
        cout << u << " ";
        for (int v : adj[u]) {
            if (dist[v] == -1) {
                dist[v] = dist[u] + 1;
                q.push(v);
            }
        }
    }
    cout << endl;
    return 0;
}`,
    stdin: '6 6\n0 1\n0 2\n1 3\n2 3\n3 4\n2 5',
    suggestedRoles: {},
  },
];
