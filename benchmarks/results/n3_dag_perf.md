# N3 & R8: Hiệu năng Bao đóng bắc cầu + Rút gọn Hasse trên DAG 5.000 đỉnh / 25.000 cạnh

- **Cấu hình máy:** `macOS-15.8.3-arm64-arm-64bit-Mach-O` (`arm64`, 8 CPU, Python 3.15.2)
- **Seed cố định:** `20261212` · Số cạnh Hasse tối giản (khớp 100% NetworkX): **19,312** / 25,000

| Cài đặt | Median (s) | IQR (s) | Tăng tốc so với Bitset |
|---|---:|---:|---:|
| **CurriPath Reverse-Topo Bitset (`dag_reduction_bitset`)** | **0.0257 s** | 0.0018 s | **1.00× (mục tiêu < 60s: ĐẠT)** |
| Baseline Python `set` (trước tối ưu R8) | 0.6395 s | — | **24.9× chậm hơn** |
| NetworkX (`transitive_closure_dag` + `transitive_reduction`) | 12.5296 s | 0.4669 s | **488.4× chậm hơn (mục tiêu ≥ 10×: ĐẠT)** |
