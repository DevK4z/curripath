# CodeLens & CurriPath — Học thuật toán & Lập lộ trình học tập theo quan hệ tiên quyết

> **Hợp nhất đầy đủ toàn bộ tính năng của CodeLens** (Trực quan hóa C++/GDB, Chạy C++ native, Lộ trình học `./lo-trinh/`, Ngân hàng 159 bài tập, Trợ lý DSA, Chế độ làm bài thi + SEB) **cùng module tính năng mới CurriPath — Đề tài 05 (`★★★☆`, Toán rời rạc, Trường ĐH Việt Nhật – ĐHQGHN)** ngay trên thanh điều hướng (**Lộ trình CTĐT** / `#ctdt`).

- **Web App (GitHub Pages):** https://devk4z.github.io/curripath/ (mở thẳng CurriPath: https://devk4z.github.io/curripath/#ctdt)
- **Triển khai CurriPath API (1-click Render Blueprint):** [![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/DevK4z/curripath)
  > Sau khi Render tạo xong dịch vụ CurriPath API (`https://<service>.onrender.com`), gắn biến repository `VITE_CURRIPATH_API_URL` bằng lệnh `gh variable set VITE_CURRIPATH_API_URL --body "https://<service>.onrender.com" -R DevK4z/curripath` và chạy lại workflow **Deploy to GitHub Pages** (hoặc dán thẳng URL API vào thanh kết nối ngay trên giao diện CurriPath). CodeLens C++ runner trên Pages đã được nối sẵn tới `VITE_API_BASE_URL`.

---

## Tính năng chính (F1–F6)

- **F1 — Nhập & Kiểm tra CTĐT (`.csv` / `.xlsx`):** Tải lên chương trình đào tạo (hỗ trợ UTF-8 BOM từ Excel Windows), kiểm tra lỗi lược đồ theo từng dòng và phát hiện **chu trình tiên quyết chặt** cũng như **chu trình hỗn hợp tiên quyết + song hành** bằng Tarjan SCC, hiển thị rõ đường đi chu trình `A → B → ... → A`.
- **F2 — Biểu đồ Hasse tương tác (Cytoscape.js):** Rút gọn bắc cầu duy nhất trên DAG bằng bitset theo thứ tự topo ngược, phân tầng học phần tự động với 3 trạng thái (*Đã học*, *Đủ điều kiện*, *Chưa đủ điều kiện*); bấm trực tiếp vào học phần để cập nhật bảng điểm.
- **F3 — Lập lộ trình học kỳ tối ưu:** Hỗ trợ đồng thời giới hạn số môn ($k$), giới hạn tín chỉ ($L$), kỳ mở lớp chẵn/lẻ, môn học song hành ($Q$), và chọn đồng thời nhóm học phần tự chọn $(G_j, m_j)$. Bao gồm 5 thuật toán tự cài đặt: **Unbounded DP ($k=\infty$)**, **Hu (1961)** (in-tree & out-tree), **Coffman–Graham (1972)** (tối ưu $k=2$), **List Heuristic**, và **Exact Branch & Bound** với đầy đủ siêu dữ liệu M4 (`status`, `LB`, `UB`, `gap`, `runtime_ms`).
- **F4 — Gợi ý tự chọn theo kỹ năng nghề nghiệp (Weighted Set Cover):** So sánh trực tiếp **Chvátal Greedy ($H(d)$)** và **Exact Branch & Bound** trên tập kỹ năng mục tiêu $K^*$, trực quan hóa **đồ thị hai phía Học phần ↔ Kỹ năng**, cảnh báo kỹ năng chưa có môn phủ, hiển thị môn tiên quyết cần học trước và nút **"Đưa vào lộ trình (F3)"**.
- **F5 — Phân tích tác động trượt môn (What-If):** Mô phỏng trượt 1 hoặc nhiều học phần sau kỳ thi $t_0$ (giữ nguyên các môn đã qua ở kỳ $\le t_0$, tôn trọng chẵn/lẻ khi học lại, tùy chọn đổi môn tự chọn thay thế), tính chính xác độ trễ tốt nghiệp (`+Δ kỳ`) và danh sách môn bị dời lịch dây chuyền.
- **F6 — Xuất PDF tiếng Việt & Phân quyền RBAC:** Xuất lộ trình ra tệp PDF UTF-8 đầy đủ dấu tiếng Việt (ReportLab + Unicode TTF), đăng ký/đăng nhập JWT với 2 vai trò `student` (lưu lộ trình cá nhân) và `staff` (quản trị danh mục CTĐT chung).

---

## Kiến trúc dự án (R1–R2)

```text
curripath/
├── core/          # Thư viện thuật toán thuần Python (0 import networkx/ortools/scipy/pulp)
│   ├── src/curripath_core/  # models, io, graph, scheduling, electives, impact
│   └── tests/               # pytest + Hypothesis M2 (branch coverage 89%) + mutmut
├── api/           # FastAPI REST (/api/v1/*), SQLite, PBKDF2+JWT RBAC, ReportLab PDF
├── frontend/      # React 19 + TypeScript + Vite + Tailwind v4 + Cytoscape.js
├── data/          # 4 CTĐT đại học thực tế (VJU BCSE, VJU EMJM, UET CS, HUST IT1) + SOURCES.md
├── lean/          # Chứng minh hình thức Lean 4 (HasTopoOrder G ↔ Acyclic G, 0 sorry)
├── benchmarks/    # Thực nghiệm tái lập với seed cố định (N1, N2, N3 + cProfile R8)
├── docs/          # math-notes.md (M1–M7), spec & plan
└── docker-compose.yml
```

---

## Hướng dẫn chạy nhanh

### 1. Chạy cục bộ (Development)

```bash
# 1. Cài đặt môi trường Python (core + api)
python3 -m venv .venv
.venv/bin/pip install -e ./core[dev] -e ./api[dev]

# 2. Chạy Backend API (http://localhost:8000, Swagger: /docs)
.venv/bin/uvicorn curripath_api.main:app --reload --port 8000

# 3. Ở terminal khác, chạy Frontend (http://localhost:5173)
cd frontend && npm install && npm run dev
```

**Tài khoản mẫu cài sẵn (RBAC):**
- Sinh viên: `student` / `student123` (lưu bảng điểm & lộ trình cá nhân)
- Cán bộ đào tạo: `staff` / `staff123` (thêm/xóa CTĐT trong danh mục chung)

### 2. Chạy bằng Docker Compose (R7)

```bash
docker compose up --build
# Frontend: http://localhost:5173  |  API: http://localhost:8000/api/v1/health
```

---

## Kiểm thử, Kiểm chứng Hình thức & Thực nghiệm

```bash
# Core tests + kiểm tra độ phủ nhánh >= 85% (đạt 89%) + strict mypy
.venv/bin/pytest core/tests --cov=curripath_core --cov-branch --cov-fail-under=85 -v
.venv/bin/mypy --config-file core/pyproject.toml core/src
.venv/bin/mypy --config-file api/pyproject.toml api/src

# API integration tests
.venv/bin/pytest api/tests -v

# Frontend unit tests & production build
cd frontend && npm test && npm run build

# Lean 4 formal proof (M6 — 0 sorry)
cd lean && lake build

# Chạy lại toàn bộ thực nghiệm N1–N3 (seed=20261212)
./benchmarks/run_all.sh
```

### Tóm tắt kết quả nổi bật (chi tiết trong [`docs/math-notes.md`](docs/math-notes.md))

| Hạng mục | Tiêu chuẩn đề bài | Kết quả đo được |
|---|---|---|
| **Branch Coverage (`curripath_core`)** | $\ge 85\%$ | **89%** (mọi module $\ge 85\%$) |
| **Mutation Testing (`graph.py`)** | Chạy `mutmut` trên $\ge 1$ module | **88.6% kill rate** (367 / 414 mutants) |
| **Lean 4 Proof (M6)** | 0 `sorry`, compile `lake build` | **ĐẠT** (`[propext, Classical.choice, Quot.sound]`) |
| **N1 — 4 CTĐT đại học thực tế** | $\ge 4$ CTĐT từ $\ge 2$ trường | **4 CTĐT từ 3 trường** (VJU, UET, HUST), B&B tối ưu 4/4 |
| **N2 — 1.000 DAG ngẫu nhiên ($|C'| \le 30$)** | Đối chiếu CP-SAT, Graham, Hu | B&B khớp CP-SAT **1000/1000 (100%)**, median **0.70 ms** (nhanh hơn CP-SAT 3×); Hu **200/200 (100%)** |
| **N3 — DAG 5.000 đỉnh / 25.000 cạnh** | $< 60\text{s}$ và $\ge 10\times$ NetworkX | **0.0257 s** median (**488.4×** nhanh hơn NetworkX 12.53 s) |
