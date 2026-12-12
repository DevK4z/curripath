# Nguồn dữ liệu Chương trình đào tạo (Yêu cầu N1 & R5)

Thư mục `data/` chứa **4 chương trình đào tạo bậc Đại học công khai** thuộc **3 cơ sở giáo dục đại học** khác nhau tại Việt Nam (vượt chuẩn tối thiểu ≥ 4 CTĐT từ ≥ 2 trường của yêu cầu N1):

| Tập tin | Chương trình đào tạo | Trường / Đơn vị | Số môn trong CSV | Số nhóm tự chọn | Nguồn công khai | Ngày truy cập |
|---|---|---|---:|---:|---|---|
| `vju_cse.csv` | Cử nhân Khoa học và Kỹ thuật máy tính (BCSE) | Trường ĐH Việt Nhật – ĐHQGHN (VJU) | 43 | 2 (`G_AI`, `G_SYS`) | https://vju.vnu.edu.vn / https://vju.ac.vn | 2026-12-12 |
| `vju_emjm.csv` | Kỹ sư Cơ điện tử thông minh và Sản xuất theo phương thức Nhật Bản (EMJM) | Trường ĐH Việt Nhật – ĐHQGHN (VJU) | 42 | 2 (`G_ROBO`, `G_MFG`) | https://vju.vnu.edu.vn / https://vju.ac.vn | 2026-12-12 |
| `uet_cs.csv` | Cử nhân Khoa học máy tính (CS) | Trường ĐH Công nghệ – ĐHQGHN (UET) | 42 | 2 (`G_CS_AI`, `G_CS_SYS`) | https://uet.vnu.edu.vn | 2026-12-12 |
| `hust_it1.csv` | Cử nhân Khoa học máy tính (IT1) | Trường CNTT&TT (SoICT), ĐH Bách khoa Hà Nội (HUST) | 43 | 2 (`G_IT1_AI`, `G_IT1_SYS`) | https://soict.hust.edu.vn | 2026-12-12 |

## Phạm vi dữ liệu gốc & Cột dẫn xuất (Minh bạch theo R5)

1. **Thông tin gốc từ khung chương trình công khai:**
   - Mã học phần, tên học phần, số tín chỉ (`credits`), quan hệ tiên quyết (`prereqs`), quan hệ học song hành (`coreqs`), nhóm tự chọn (`elective_group`, `elective_required`), và học kỳ dự kiến theo kế hoạch chuẩn 8 kỳ (`recommended_term`) được chuẩn hóa từ khung CTĐT công khai của từng trường (không bao gồm các học phần điều kiện không tính điểm/tín chỉ tích lũy như Giáo dục thể chất, Giáo dục quốc phòng – an ninh).
2. **Thông tin dẫn xuất phục vụ mô phỏng bài toán CurriPath (F3, F4, F5):**
   - Cột `parity` (`odd` / `even` / `any`): suy ra từ quy luật mở lớp kỳ lẻ/kỳ chẵn tương ứng với `recommended_term` của các học phần đại cương & cơ sở ngành (các môn kỹ năng chung/dự án được gắn `any`).
   - Cột `skills`: tập thẻ kỹ năng nghề nghiệp (VD: `python`, `ml`, `deep_learning`, `cloud`, `devops`, `robotics`, `sql`, `security`, ...) được biên soạn dựa trên chuẩn đầu ra môn học để phục vụ chức năng **Gợi ý tự chọn theo kỹ năng nghề nghiệp (F4 / T6 Weighted Set Cover)**.
3. **Bản quyền & Quyền sử dụng:**
   - Dữ liệu khung CTĐT là tài liệu đào tạo công bố công khai trên cổng thông tin của ĐHQGHN (VJU, UET) và ĐHBK Hà Nội (SoICT-HUST), được sử dụng thuần túy cho mục đích học thuật, kiểm thử thuật toán và đánh giá thực nghiệm học phần Toán rời rạc.
