# CurriPath — Bản thiết kế kỹ thuật (Đề tài 05, Toán rời rạc)

## 1. Mục tiêu & Bối cảnh

Xây dựng **CurriPath** (Đề tài 05: *Lập lộ trình học tập theo quan hệ tiên quyết*, mức `★★★☆`, Học phần Toán rời rạc – Trường ĐH Việt Nhật) bằng cách clone nền tảng giao diện & quy trình CI từ **CodeLens** (`DevK4z/codelens`) sang một dự án độc lập tại `/Users/kaztran/.gemini/antigravity/scratch/curripath`.

- **Kế thừa từ CodeLens:** React 19 + Vite + Tailwind v4, bộ design token Dark/Light (`globals.css`), bố cục header gọn & workspace 2 cột, và cấu trúc GitHub Actions CI.
- **Thay thế / xây mới cho Đề tài 05:** Gỡ bỏ IDE C++, GDB visualizer, ExamMode/SEB và DSA Tutor; dựng kiến trúc 3 lớp chuẩn **Python Core (`curripath_core`) + FastAPI (`curripath_api`) + React (`Cytoscape.js`) + Lean 4 (`lean/`)** đáp ứng trọn vẹn `F1–F6`, `T1–T7`, `N1–N3`, `M1–M7` và `R1–R9`.

---

## 2. Mục tiêu, Phạm vi & Ràng buộc (Goals / Non-Goals / Anti-Goals)

### Goals (Bắt buộc)
- **Chức năng sản phẩm (F1–F6):**
  - **F1:** Nhập CTĐT từ `.csv` / `.xlsx` có kiểm tra định dạng từng dòng; phát hiện vòng tiên quyết và chỉ ra chu trình cụ thể `[c1 → c2 → ... → c1]`.
  - **F2:** Vẽ **sơ đồ Hasse** (rút gọn bắc cầu) theo tầng bằng Cytoscape.js, tô 3 màu trạng thái: *Đã học*, *Đủ điều kiện học*, *Chưa đủ điều kiện*.
  - **F3:** Nhập bảng điểm sinh viên, sinh lộ trình cực tiểu số học kỳ $H$ thỏa: tiên quyết $(a, b) \in R^+ \Rightarrow s(a) < s(b)$, giới hạn $k$ môn/kỳ, giới hạn $L$ tín chỉ/kỳ, học phần chỉ mở kỳ chẵn/lẻ, song hành $Q$ ($s(a) \le s(b)$), và chọn đủ $m_j$ môn của từng nhóm tự chọn $(G_j, m_j)$ đồng thời khi xếp lịch.
  - **F4:** Gợi ý môn tự chọn theo định hướng nghề nghiệp: chọn tập môn phủ tập kỹ năng mục tiêu $K^*$ với tổng tín chỉ nhỏ nhất; hiển thị đồ thị hai phía học phần–kỹ năng.
  - **F5:** Phân tích ảnh hưởng (what-if): nếu trượt học phần $c$ ở kỳ $t_0$ thì tốt nghiệp bị chậm bao nhiêu kỳ và những môn nào bị đẩy lùi.
  - **F6:** Xuất lộ trình ra **PDF** (hỗ trợ đầy đủ dấu tiếng Việt); phân quyền tài khoản **Sinh viên (`student`)** và **Cán bộ đào tạo (`staff`)**.
- **Thuật toán lõi tự cài đặt & Chứng minh (T1–T7, M1–M7):**
  - **T1:** Warshall $O(n^3)$, Warshall bitset, bao đóng & rút gọn bắc cầu trên DAG theo thứ tự tô pô ngược bằng hợp bitset, sắp xếp tô pô Kahn & DFS (trích chu trình).
  - **T2:** $k = \infty$ bằng QHĐ đường đi dài nhất trên DAG theo thứ tự tô pô.
  - **T3:** Coffman–Graham (tối ưu khi $k = 2$), heuristic danh sách theo đường đi còn lại dài nhất, và **nhánh cận (Branch & Bound)** kèm cận dưới $\max(\text{đường dài nhất}, \lceil |C'|/k \rceil, \lceil \sum \text{tc}/L \rceil)$ và báo cáo M4 `(LB, UB, gap, status, runtime_ms)`.
  - **T4:** Đối chiếu tỷ số thực nghiệm các heuristic danh sách với cận Graham $(2 - 1/k)$ khi bỏ ràng buộc tín chỉ.
  - **T5:** Thuật toán Hu (1961) cho rừng hướng vào và đảo chiều cho rừng hướng ra.
  - **T6:** Phủ tập có trọng số (Weighted Set Cover): tham lam Chvátal đạt tỷ số $H(d)$ + bộ giải chính xác Branch & Bound tự cài đặt cho dữ liệu nhỏ.
  - **T7:** Rút gọn bắc cầu của DAG là duy nhất.
  - **M1, M2, M3, M5, M7 (Tài liệu toán học kèm code trong `docs/math-notes.md`):**
    - **M1:** Phát biểu hình thức đầy đủ dữ liệu vào/ra, biến quyết định, ràng buộc, hàm mục tiêu và ánh xạ thực tiễn → toán học.
    - **M2 (Các bất biến bắt buộc kiểm thử thuộc tính bằng `Hypothesis` ở R3):**
      1. Thứ tự tô pô hợp lệ: mọi cạnh $(u, v) \in R$ thỏa $\text{pos}(u) < \text{pos}(v)$ và không tồn tại chu trình; ngược lại nếu không có thứ tự tô pô thì chu trình trích xuất phải là chu trình thật trong $R$.
      2. Bao đóng & rút gọn bắc cầu: `closure(reduction(G)) == closure(G)`, không có cạnh thừa trong `reduction(G)`, và `warshall_matrix == warshall_bitset == dag_closure_bitset`.
      3. Tính duy nhất của rút gọn bắc cầu trên DAG (T7): không phụ thuộc thứ tự đỉnh/cạnh đầu vào.
      4. Tính hợp lệ lịch học (F3/T2–T5): mọi môn $C'$ được xếp đúng 1 kỳ, thỏa mọi cạnh $R^+$, $Q$, giới hạn $k$, $L$, chẵn/lẻ, và nhóm tự chọn $(G_j, m_j)$.
      5. Tính đúng các cận: $H_{\text{opt}} \ge \text{LB}$, $H_{\text{list}} \le (2 - 1/k) \cdot H_{\text{opt}}$ (khi bỏ $L$), Hu đạt tối ưu trên mọi rừng cây, Coffman–Graham đạt tối ưu khi $k = 2$.
      6. Phủ tập có trọng số (T6): nghiệm phủ đủ mọi kỹ năng khả phủ trong $K^*$, và $\text{cost}_{\text{greedy}} \le H(d) \cdot \text{cost}_{\text{opt}}$.
      7. Phân tích ảnh hưởng (F5): với bộ giải chính xác, `delay_semesters >= 0` và mọi môn ở kỳ $\le t_0$ (trừ môn trượt) giữ nguyên kỳ đã học.
    - **M3 & M7:** Phân tích độ phức tạp thời gian/bộ nhớ xấu nhất và cận dưới / tính NP-khó ($P \mid \text{prec}, p_j = 1 \mid C_{\max}$ – Ullman 1975; Weighted Set Cover – Karp/Chvátal).
    - **M4:** Mọi thuật toán tối ưu trả về `(status, lb, ub, gap, runtime_ms, stop_reason)`.
    - **M5:** Tách biệt rõ 3 nhóm kết quả (đã chứng minh / đo trên tập thử / nhận định cần kiểm chứng thêm) trong output thực nghiệm và `docs/math-notes.md`.
  - **M6 (Lean 4):** Tệp `lean/CurriPath/TopoAcyclic.lean` chứng minh đầy đủ `HasTopoOrder G ↔ Acyclic G` trên đồ thị hữu hạn `Fin n`, **không còn `sorry`**, chạy tự động trong GitHub Actions CI.
- **Dữ liệu & Tiêu chí nghiệm thu (N1–N3):**
  - **N1:** $\ge 4$ CTĐT công khai thực tế của $\ge 2$ trường đại học Việt Nam (ghi nguồn, giấy phép, ngày truy cập trong `data/SOURCES.md`) + script `bench_n1_curricula.py` và bảng so sánh số kỳ tối thiểu với kế hoạch đào tạo chuẩn (`recommended_term`).
  - **N2:** Script `bench_n2_scheduling.py` (hạt giống cố định): 1.000 đồ thị ngẫu nhiên $|C'| \le 30$ đối chứng nhánh cận với **OR-Tools CP-SAT**, báo cáo tỷ lệ tối ưu & sai lệch heuristic so với cận Graham, xác nhận Hu đạt tối ưu 100% trên rừng cây; 200 bộ dữ liệu gợi ý tự chọn so sánh tham lam với tối ưu.
  - **N3:** Script `bench_n3_dag_perf.py`: DAG tổng hợp 5.000 đỉnh, 25.000 cạnh — bao đóng + rút gọn bắc cầu chạy **< 60 giây** và **nhanh hơn $\ge 10\times$ NetworkX**, kèm phân tích `cProfile` trước/sau tối ưu (R8, báo cáo trung vị & IQR, cấu hình máy).
- **Quy chuẩn phần mềm (R1–R9):**
  - **R1:** Tự cài đặt 100% lõi trong `core/src/curripath_core/`; `networkx` và `ortools` chỉ nằm trong `dev/bench` dependencies cho `tests/` và `benchmarks/`.
  - **R2:** Kiến trúc 3 lớp tách biệt (`core/` Python, `api/` FastAPI, `frontend/` React).
  - **R3:** `pytest` đạt **branch coverage lõi $\ge 85\%$**, kiểm thử đối chứng (vét cạn / OR-Tools / NetworkX), **Hypothesis** cho đủ 7 nhóm bất biến M2, và **mutation testing (`mutmut`)** trên mô-đun `graph.py` kèm báo cáo tỷ lệ đột biến bị phát hiện (R3 yêu cầu báo cáo tỷ lệ, không ép ngưỡng cứng).
  - **R4–R9:** Docker Compose chạy 1 lệnh, seed cố định, xử lý dữ liệu sai định dạng không crash, GitHub Actions CI chạy `pytest` + branch coverage $\ge 85\%$ + `mypy` + API tests + Frontend `tsc/build` + `lake build` (Lean 4).

### Non-Goals
- Hai **Hướng mở rộng** không bắt buộc (MDP dưới bất định xác suất trượt; biên Pareto đa mục tiêu) chưa làm ở phiên bản v1.0 vì đề ở mức `★★★☆`, nhưng mô hình dữ liệu giữ sạch để mở rộng được ngay nếu nhóm muốn cộng điểm thưởng.
- Không giữ lại IDE C++, GDB, ExamMode/SEB hay DSA Tutor của CodeLens.
- Không soạn báo cáo PDF 25–40 trang hay quay video demo 5 phút (nhưng cung cấp sẵn `docs/math-notes.md` và toàn bộ bảng số liệu CSV/JSON từ `benchmarks/` để nhóm đưa thẳng vào báo cáo).

### Anti-Goals
- Không import `networkx` / `ortools` / `scipy` trong `core/src/curripath_core/`.
- Không để `sorry` trong tệp Lean 4.
- Không bịa đặt CTĐT không có nguồn công khai xác thực.

---

## 3. Các phương án đã cân nhắc

| Phương án | Tóm tắt | Đánh đổi | Quyết định |
|---|---|---|---|
| **1. Dự án độc lập `curripath` clone khung UI CodeLens** | Clone ra `/Users/kaztran/.gemini/antigravity/scratch/curripath`, giữ React/Vite/Tailwind Dark+Light + CI, bỏ C++/GDB, thêm Python Core + FastAPI + Lean 4 | Đúng chuẩn R2 (3 lớp Python + React), sạch sẽ để nhóm tạo repo Git riêng nộp bài | **Đã chọn** |
| **2. Nhúng vào repo `codelens` gốc** | Giữ nguyên IDE C++/Node backend, thêm Python API song song | 2 backend cồng kềnh, lẫn lịch sử commit cũ với bài tập lớn | Loại |
| **3. Viết lõi thuật toán bằng TypeScript trong Node** | Tái dùng backend Express cũ | Trái khuyến nghị Python (R2), mất hệ sinh thái Hypothesis/OR-Tools/NetworkX/mutmut | Loại |

---

## 4. Kiến trúc & Các quyết định thiết kế chi tiết

### 4.1 Cấu trúc thư mục
```text
/Users/kaztran/.gemini/antigravity/scratch/curripath/
├── core/                         # Lớp 1: Thư viện lõi Python (ZERO networkx/ortools)
│   ├── pyproject.toml            # Python 3.11+, mypy strict, pytest-cov --cov-branch, mutmut
│   ├── src/curripath_core/
│   │   ├── models.py             # Course, ElectiveGroup, Curriculum, Constraints, ScheduleResult, SkillCoverResult, ImpactResult
│   │   ├── io.py                 # Đọc/kiểm tra CSV & XLSX (openpyxl), báo lỗi rõ dòng/cột
│   │   ├── graph.py              # Kahn, DFS + trích chu trình, Warshall O(n^3) & bitset, DAG bitset closure & Hasse reduction, phân tầng
│   │   ├── scheduling.py         # Unbounded DP (T2), Coffman–Graham (T3), List heuristic (T3/T4), Hu in/out-tree (T5), Branch & Bound (T3/F3)
│   │   ├── electives.py          # Weighted Set Cover: Chvátal greedy + exact Branch & Bound (T6/F4)
│   │   └── impact.py             # Phân tích ảnh hưởng trượt môn sau thi (F5)
│   └── tests/                    # pytest (>=85% branch cov) + Hypothesis (M2) + OR-Tools/NetworkX oracle
├── api/                          # Lớp 2: FastAPI REST API + SQLite + PDF
│   ├── pyproject.toml
│   ├── src/curripath_api/
│   │   ├── main.py               # FastAPI, CORS, /health, error handlers
│   │   ├── auth.py               # JWT + PBKDF2, vai trò student & staff, tài khoản demo
│   │   ├── db.py                 # SQLite (curricula, users, transcripts, saved_plans)
│   │   ├── pdf_export.py         # ReportLab + font Unicode tiếng Việt (DejaVuSans/NotoSans)
│   │   └── schemas.py            # Pydantic v2 schemas
│   └── tests/test_api.py         # TestClient kiểm tra F1–F6 & RBAC
├── frontend/                     # Lớp 3: React + Vite + Tailwind v4 (kế thừa từ CodeLens)
│   └── src/
│       ├── styles/globals.css    # Giữ design tokens Dark/Light & layout gọn của CodeLens
│       ├── api/client.ts         # Typed API client + JWT bearer
│       └── components/           # Header, CurriculumTab (F1), HasseView (F2, Cytoscape.js),
│                                 # PlannerTab (F3+N1+F6 PDF), CareerTab (F4), ImpactTab (F5), AuthModal (F6)
├── lean/                         # M6: Kiểm chứng hình thức Lean 4 (thuần Lean 4 std, không tải Mathlib)
│   ├── lean-toolchain
│   ├── lakefile.lean
│   └── CurriPath/TopoAcyclic.lean
├── data/                         # N1: 4 CTĐT công khai (>= 2 trường) + SOURCES.md
├── benchmarks/                   # N1, N2, N3, R8: bench_n1_curricula.py, bench_n2_scheduling.py, bench_n3_dag_perf.py, run_all.sh
├── docs/math-notes.md            # Tóm tắt M1–M7 (phát biểu, bất biến, chứng minh, độ phức tạp, phạm vi kết luận)
├── docker-compose.yml            # R4, R7: 1 lệnh chạy cả api + frontend
└── .github/workflows/ci.yml      # R9: pytest+branch-cov>=85%, mypy, api test, frontend build, Lean 4 `lake build`
```

### 4.2 Các quyết định kỹ thuật đã chốt (Our Calls — bạn kiểm tra khi duyệt)

1. **Hợp đồng tối ưu của Branch & Bound (T3, N2, F3):**
   - **Trên N2 (1.000 đồ thị ngẫu nhiên $|C'| \le 30$):** Chạy đúng bài toán $P \mid \text{prec}, p_j = 1 \mid C_{\max}$ (ràng buộc tiên quyết + giới hạn $k$ môn/kỳ, khớp đúng T3/T4/T5 và cận Graham). Nhánh cận dùng lan truyền khung thời gian (EST/LFT từ đường dài nhất) + memoization trạng thái bitmask để đạt **100% tối ưu khớp OR-Tools CP-SAT** không timeout.
   - **Trên F3 thực tế (40–60 môn có đủ $L$ tín chỉ, chẵn/lẻ, song hành $Q$, nhóm tự chọn $(G_j, m_j)$):** Nhánh cận chạy chế độ *anytime* với `time_limit_s` (mặc định 5s trên web), luôn trả nghiệm khả thi tốt nhất kèm `(status, LB, UB, gap, runtime_ms)` theo M4; người dùng cũng chọn được các thuật toán nhanh (`dp_unbounded`, `hu`, `coffman_graham`, `list_heuristic`).
   - **Hiệu năng N3 (5.000 đỉnh / 25.000 cạnh):** Lõi Python bitmask `int` thực thi phép toán bit ở tầng C (đủ nhanh hơn $\ge 10\times$ NetworkX); chỉ biên dịch thêm phần mở rộng C/Cython nếu đo `cProfile` thấy chưa vượt mốc $10\times$.

2. **Mô hình trượt môn cho F5 (Post-exam failure model):**
   - Khi giả lập trượt môn $c$ (hoặc nhiều môn cùng kỳ $t_0$) trong lộ trình gốc $S$: **tất cả các môn khác đã học ở kỳ $1 \dots t_0$ giữ nguyên cố định** (không kéo ngược môn ở kỳ sau về lấp chỗ kỳ $t_0$ đã thi xong).
   - Môn trượt $c$ buộc học lại ở kỳ $s(c) \ge t_{\text{next}}(c)$ (kỳ gần nhất $> t_0$ khớp tính chẵn/lẻ của $c$), và toàn bộ các môn còn lại từ kỳ $> t_0$ được xếp lại tối ưu từ kỳ $t_0 + 1$.
   - Với môn tự chọn $c \in G_j$: mặc định *"học lại đúng môn $c$"*, kèm tùy chọn *"cho phép đổi sang môn khác cùng nhóm $G_j$"*.
   - Nếu kỳ gốc dùng heuristic có thể gặp nghịch lý Graham, API trả thêm cảnh báo rõ ràng và khuyến nghị dùng chế độ chính xác để đảm bảo đơn điệu `delay >= 0`.

3. **Tách bạch T6 thuần túy và tư vấn thực tế ở F4:**
   - Lõi `electives.py` giải đúng bài toán **Weighted Set Cover thuần** (giữ nguyên cận tỷ số $H(d)$ của Chvátal và chuẩn benchmark 200 ca của N2).
   - Trên giao diện `CareerTab.tsx`, nếu môn được gợi ý còn thiếu môn tiên quyết chưa học, UI hiển thị cảnh báo các tiên quyết cần đi kèm và có nút **"Đưa vào lộ trình (F3)"** (tự động đưa cả môn gợi ý + tiên quyết của nó sang tab Lập lộ trình).

4. **Dữ liệu CTĐT thực tế N1 & thuộc tính bổ sung:**
   - Thu thập **4 CTĐT công khai thực tế từ $\ge 2$ trường đại học Việt Nam** (ví dụ: ĐH Việt Nhật – VJU CSE & VJU BJS/Fintech, ĐH Công nghệ – UET-VNU KHMT, ĐH Bách khoa Hà Nội – HUST IT1), ghi rõ URL nguồn, giấy phép/nguồn công khai, ngày truy cập và cột `recommended_term` trong `data/SOURCES.md`.
   - `benchmarks/bench_n1_curricula.py` và một thẻ đối chiếu trong `PlannerTab.tsx` so sánh số học kỳ tối thiểu tìm được (ở $k = \infty$ và ở mức trần tín chỉ chuẩn $L = 20, 24$) với số học kỳ của kế hoạch đào tạo chuẩn.
   - Các cột `skills` (cho F4) và `parity`/`coreqs` nếu tài liệu gốc không ghi rõ sẽ được gắn nhãn dẫn xuất minh bạch trong `data/SOURCES.md` và có nút bật/tắt chế độ *Thuần CTĐT gốc (cho N1)* vs *Đầy đủ tính năng (cho F3/F4)*. Nhóm tự chọn giữ đúng mô hình đếm $(G_j, m_j)$ theo đề bài.

5. **Phân quyền F6 (Guest / `student` / `staff`):**
   - **Khách chưa đăng nhập:** Xem được các CTĐT mẫu/thực tế, chạy thử F1–F5 (kể cả tải CSV/XLSX kiểm tra chu trình tạm trong phiên mà không ghi vào kho chung) để mở link demo là dùng được ngay (R7).
   - **Sinh viên (`student`):** Thêm quyền lưu bảng điểm & lộ trình cá nhân vào SQLite và xuất PDF (gọi tạo/sửa/xóa kho CTĐT chung sẽ trả `403 Forbidden`).
   - **Cán bộ đào tạo (`staff`):** Toàn quyền thêm/sửa/xóa CTĐT trong kho chung (`POST/PUT/DELETE /api/v1/curricula`) và quản lý dữ liệu chuẩn.
   - Tài khoản demo sẵn (`student`/`student123`, `staff`/`staff123`) hiển thị sẵn nút điền nhanh trên màn hình đăng nhập.

---

## 5. Phần để ngỏ cho bước triển khai

- Bố cục chi tiết node/edge, zoom/fit và hiệu ứng hover của Cytoscape.js trong `HasseView` và `CareerTab` (bám sát palette Dark/Light của CodeLens).
- Thứ tự cắt tỉa nhánh và phá đối xứng chi tiết bên trong `schedule_branch_and_bound` (miễn đạt 100% khớp OR-Tools CP-SAT trên 1.000 đồ thị ở N2).
- Chọn bộ tham số sinh đồ thị chuẩn cho N2 (mật độ cạnh, hỗn hợp DAG tổng quát + rừng cây hướng vào/hướng ra cho Hu) với hạt giống cố định ghi trong `benchmarks/`.
