# N2: Thực nghiệm Lập lịch (1.000 đồ thị ngẫu nhiên) & Weighted Set Cover (200 bộ)

- **Seed cố định:** `20261212`
- **1.000 DAG ngẫu nhiên ($|C'| \in [8, 30], k \in \{2,3,4\}$):**
  - Branch & Bound khớp OR-Tools CP-SAT: **1000/1000 (100.0%)**, median = **0.695 ms** (IQR 0.565 ms) vs CP-SAT median = **2.052 ms** (IQR 1.161 ms)
  - Coffman–Graham ($k=2$) tối ưu tuyệt đối: **323/323 (100.0%)**
  - List Heuristic: tỉ lệ $H_{\text{list}}/\text{OPT}$ median = **1.0**, max = **1.0** (vi phạm cận Graham $(2-1/k)$: **0**)
- **200 rừng in-tree / out-tree (Thuật toán Hu 1961):**
  - Khớp tối ưu CP-SAT: **200/200 (100.0%)**, median = **0.0989 ms**
- **200 bộ Weighted Set Cover (Chvátal Greedy vs Exact B&B):**
  - Exact B&B tối ưu: **200/200**, median = **0.1133 ms** (IQR 0.0864 ms)
  - Tỉ lệ Greedy/Exact: median = **1.0**, max = **1.5** (vi phạm cận $H(d)$: **0**)
