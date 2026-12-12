// Ngân hàng câu hỏi lý thuyết (trắc nghiệm 4 lựa chọn), soạn theo slide bài giảng và ngân hàng bài tập của từng chương.
// L8/L9 bám slide Python (Bài 24–29); các chương khác dùng code C++ như phần bài tập của CodeLens.
// Mọi câu có kết quả tính toán (trộn, phân hoạch, tìm kiếm, băm, quay lui, QHĐ, heap, đồ thị…) đã được kiểm tra bằng cách chạy code.
// Vị trí đáp án đúng được rải đều A–D trong từng chương; lựa chọn đúng không được dài hẳn các lựa chọn khác (theory.test.ts kiểm tra).
import type { Difficulty } from './exams.ts';

export interface TheoryQuestion {
  id: string;
  chapter: string;
  difficulty: Difficulty;
  prompt: string;
  /** Đoạn code minh họa, nếu có. */
  code?: string;
  /** Đúng 4 lựa chọn; thứ tự hiển thị được xáo theo từng phiên thi. */
  options: string[];
  /** Chỉ số lựa chọn đúng trong `options`. */
  answer: number;
  explanation: string;
}

/**
 * Phiên bản thứ tự lựa chọn. Bản 1 (trước tháng 12/2026) luôn đặt đáp án đúng ở chỉ số 0; đề và lịch sử lưu từ bản đó
 * được đổi sang thứ tự hiện tại bằng LEGACY_OPTION_ORDER khi đọc lại.
 */
export const THEORY_VERSION = 2;

const MERGE_CODE = `def merge(A, B):
    i = j = 0
    out = []
    while i < len(A) and j < len(B):
        if A[i] <= B[j]:
            out.append(A[i]); i += 1
        else:
            out.append(B[j]); j += 1
    return out + A[i:] + B[j:]`;

const PARTITION_CODE = `def partition(S, low, high):
    pivotitem = S[low]
    j = low
    for i in range(low + 1, high + 1):
        if S[i] < pivotitem:
            j += 1
            S[i], S[j] = S[j], S[i]
    pivotpoint = j
    S[low], S[pivotpoint] = S[pivotpoint], S[low]
    return pivotpoint`;

const BIN_SEARCH_CODE = `def bin_search(nums, x):
    low, high = 0, len(nums) - 1
    while low <= high:
        mid = (low + high) // 2
        if nums[mid] == x:
            return mid
        elif nums[mid] > x:
            high = mid - 1
        else:
            low = mid + 1
    return -1

nums = [10, 12, 13, 14, 18, 20, 25, 27, 30, 35, 40, 45, 47]`;

const SEQ_SEARCH_CODE = `def seq_search(nums, x):
    for i in range(len(nums)):
        if nums[i] == x:
            return i
    return -1

nums = [10, 12, 13, 14, 18, 20, 25, 27, 30, 35, 40, 45, 47]
print(seq_search(nums, 77))`;

const LOG_LOOP_CODE = `int dem = 0;
for (int i = 1; i < n; i *= 2)
    dem++;`;

const NESTED_LOG_CODE = `for (int i = 1; i <= n; i++)
    for (int j = 1; j <= n; j *= 2)
        x++;`;

const HARMONIC_CODE = `int s = 0;
for (int i = 1; i <= n; i++)
    for (int j = i; j <= n; j += i)
        s++;`;

const BUBBLE_L1_CODE = `for (int i = n - 1; i >= 0; i--)
    for (int j = 1; j <= i; j++)
        if (A[j - 1] > A[j]) swap(A[j - 1], A[j]);`;

const GCD_CODE = `int UCLN(int a, int b) {
    if (a == b) return a;
    if (a > b) return UCLN(a - b, b);
    return UCLN(a, b - a);
}`;

const FIB_CODE = `int Fib(int n) {
    if (n <= 2) return 1;
    return Fib(n - 1) + Fib(n - 2);
}`;

const BINARY_CODE = `void Try(int i) {          // x[1..n], in khi i > n
    if (i > n) { In(x); return; }
    for (int v = 0; v <= 1; v++) {
        x[i] = v;
        Try(i + 1);
    }
}`;

const SLOW_FAST_CODE = `Node *slow = pHead, *fast = pHead;
while (fast->pNext != nullptr && fast->pNext->pNext != nullptr) {
    slow = slow->pNext;
    fast = fast->pNext->pNext;
}`;

const DELETE_AFTER_CODE = `void XoaSau(List &l, Node *q) {
    Node *p = q->pNext;
    if (p == nullptr) return;
    q->pNext = p->pNext;
    if (p == l.pTail) /* (*) */ ;
    delete p;
}`;

const SKIP_DELETE_CODE = `// danh sách ban đầu: 1 -> 2 -> 3 -> 4
Node *p = pHead;
while (p != nullptr && p->pNext != nullptr) {
    Node *q = p->pNext;
    p->pNext = q->pNext;
    delete q;
    p = p->pNext;
}`;

const QUICK_MID_CODE = `void QuickSort(int a[], int l, int r) {
    int x = a[(l + r) / 2], i = l, j = r;
    while (i <= j) {
        while (a[i] < x) i++;
        while (a[j] > x) j--;
        if (i <= j) { swap(a[i], a[j]); i++; j--; }
    }
    if (l < j) QuickSort(a, l, j);
    if (i < r) QuickSort(a, i, r);
}`;

const BUBBLE_L7_CODE = `for (int i = 0; i < n - 1; i++)
    for (int j = n - 1; j > i; j--)
        if (a[j] < a[j - 1]) swap(a[j], a[j - 1]);`;

const INSERTION_CODE = `for (int i = 1; i < n; i++) {
    int x = a[i], j = i - 1;
    while (j >= 0 && a[j] > x) { a[j + 1] = a[j]; j--; }
    a[j + 1] = x;
}`;

const INTERCHANGE_CODE = `for (int i = 0; i < n - 1; i++)
    for (int j = i + 1; j < n; j++)
        if (a[j] < a[i]) swap(a[i], a[j]);`;

// L1: Giới thiệu & độ phức tạp
const L1: TheoryQuestion[] = [
  {
    id: 'T1-01', chapter: 'L1', difficulty: 'easy',
    prompt: 'Ký hiệu Big-O của thời gian chạy mô tả điều gì?',
    options: [
      'Cận trên tốc độ tăng khi n lớn dần',
      'Số giây chính xác khi chạy trên một máy cụ thể',
      'Số dòng lệnh trong mã nguồn chương trình',
      'Thời gian chạy tốt nhất với mọi dữ liệu vào',
    ],
    answer: 0,
    explanation: 'Big-O cho biết thời gian chạy tăng nhanh nhất cỡ nào khi kích thước dữ liệu n tăng, bỏ qua hằng số và phần bậc thấp; nó không đo số giây trên một máy cụ thể.',
  },
  {
    id: 'T1-02', chapter: 'L1', difficulty: 'easy',
    prompt: 'Rút gọn T(n) = 3n² + 5n + 100 theo ký hiệu Big-O.',
    options: ['O(n³)', 'O(n²)', 'O(n)', 'O(log n)'],
    answer: 1,
    explanation: 'Bỏ hằng số và các số hạng bậc thấp (5n, 100): số hạng trội là n², nên T(n) = O(n²).',
  },
  {
    id: 'T1-03', chapter: 'L1', difficulty: 'easy',
    prompt: 'Hai vòng lặp nối tiếp nhau (không lồng): vòng đầu chạy n lần, vòng sau chạy m lần, mỗi bước O(1). Độ phức tạp là?',
    options: ['O(n · m)', 'O(max(n, m)²)', 'O(n + m)', 'O(n)'],
    answer: 2,
    explanation: 'Các đoạn chạy nối tiếp thì cộng thời gian: O(n) + O(m) = O(n + m). Chỉ khi lồng nhau mới nhân.',
  },
  {
    id: 'T1-04', chapter: 'L1', difficulty: 'medium',
    prompt: 'Với n = 100, sau đoạn code bên dưới biến dem bằng bao nhiêu?',
    code: LOG_LOOP_CODE,
    options: ['6', '50', '100', '7'],
    answer: 3,
    explanation: 'i nhận các giá trị 1, 2, 4, 8, 16, 32, 64 (7 giá trị nhỏ hơn 100) rồi thành 128 thì dừng. Vòng lặp nhân đôi chạy khoảng log₂ n lần.',
  },
  {
    id: 'T1-05', chapter: 'L1', difficulty: 'medium',
    prompt: 'Đoạn bubble sort bên dưới thực hiện bao nhiêu phép so sánh A[j − 1] > A[j] với mảng n phần tử?',
    code: BUBBLE_L1_CODE,
    options: ['n(n − 1) / 2', 'n(n + 1) / 2', 'n²', 'n log₂ n'],
    answer: 0,
    explanation: 'Với mỗi i, vòng trong chạy i lần: 0 + 1 + … + (n − 1) = n(n − 1) / 2 phép so sánh, tức O(n²), bất kể dữ liệu vào.',
  },
  {
    id: 'T1-06', chapter: 'L1', difficulty: 'medium',
    prompt: 'Nhân hai ma trận n×n bằng thuật toán cơ bản ba vòng lặp (R[i][j] += A[i][k] * B[k][j]) cần bao nhiêu phép nhân?',
    options: ['n²', '2n²', 'n² log n', 'n³'],
    answer: 3,
    explanation: 'Có n² ô R[i][j], mỗi ô cần n phép nhân theo k: tổng n · n · n = n³, nên thuật toán là O(n³).',
  },
  {
    id: 'T1-07', chapter: 'L1', difficulty: 'medium',
    prompt: 'Với n = 10⁶ và máy làm khoảng 10⁸ phép tính mỗi giây, thuật toán nào chạy kịp trong 1 giây?',
    options: ['O(n²)', 'O(n² log n)', 'O(n log n)', 'O(2ⁿ)'],
    answer: 2,
    explanation: 'n log₂ n ≈ 10⁶ × 20 = 2·10⁷ phép tính, chạy kịp. n² = 10¹² phép tính đã cần hàng giờ.',
  },
  {
    id: 'T1-08', chapter: 'L1', difficulty: 'hard',
    prompt: 'Độ phức tạp thời gian của đoạn code bên dưới là?',
    code: NESTED_LOG_CODE,
    options: ['O(n²)', 'O(n log n)', 'O(log n)', 'O(n² log n)'],
    answer: 1,
    explanation: 'Vòng ngoài chạy n lần; vòng trong nhân đôi j nên chạy khoảng log₂ n lần. Tổng n · log n.',
  },
  {
    id: 'T1-09', chapter: 'L1', difficulty: 'hard',
    prompt: 'Thuật toán A chạy 100 · n log₂ n bước, thuật toán B chạy n² bước. Khẳng định nào đúng?',
    options: [
      'A nhanh hơn khi n đủ lớn; n nhỏ thì B có thể nhanh hơn',
      'B luôn nhanh hơn A vì hằng số của B nhỏ hơn',
      'Hai thuật toán nhanh như nhau vì cùng là hàm đa thức',
      'A luôn nhanh hơn B với mọi n ≥ 1',
    ],
    answer: 0,
    explanation: 'n = 100: A ≈ 66 400 bước, B = 10 000 bước, nên B nhanh hơn. n = 1000: A ≈ 997 000, B = 1 000 000, nên A nhanh hơn. Big-O chỉ so sánh khi n đủ lớn.',
  },
  {
    id: 'T1-10', chapter: 'L1', difficulty: 'hard',
    prompt: 'Độ phức tạp thời gian của đoạn code bên dưới là?',
    code: HARMONIC_CODE,
    options: ['O(n²)', 'O(n log n)', 'O(n)', 'O(n² log n)'],
    answer: 1,
    explanation: 'Với mỗi i, vòng trong chạy khoảng n / i lần. Tổng n/1 + n/2 + … + n/n = n · (1 + 1/2 + … + 1/n) ≈ n ln n = O(n log n).',
  },
];

// L2: Đệ quy & quay lui
const L2: TheoryQuestion[] = [
  {
    id: 'T2-01', chapter: 'L2', difficulty: 'easy',
    prompt: 'Thành phần nào bắt buộc phải có để một hàm đệ quy dừng được?',
    options: [
      'Một vòng lặp for bao quanh lời gọi',
      'Trường hợp cơ sở (điều kiện dừng)',
      'Ít nhất hai lời gọi đệ quy trong thân hàm',
      'Biến toàn cục để lưu kết quả',
    ],
    answer: 1,
    explanation: 'Trường hợp cơ sở trả kết quả trực tiếp, không gọi đệ quy. Thiếu nó, các lời gọi lồng nhau mãi đến khi tràn call stack.',
  },
  {
    id: 'T2-02', chapter: 'L2', difficulty: 'easy',
    prompt: 'GiaiThua(n) = n * GiaiThua(n − 1), GiaiThua(0) = 1. Gọi GiaiThua(4) thì có tổng cộng bao nhiêu lần gọi hàm (kể cả lần đầu)?',
    options: ['4', '24', '5', '6'],
    answer: 2,
    explanation: 'Các lời gọi: GiaiThua(4), (3), (2), (1), (0), tổng cộng 5 lần. 24 là giá trị trả về, không phải số lần gọi.',
  },
  {
    id: 'T2-03', chapter: 'L2', difficulty: 'easy',
    prompt: 'Bài toán Tháp Hà Nội với n đĩa cần ít nhất bao nhiêu lần chuyển đĩa?',
    options: ['2ⁿ − 1', '2ⁿ', 'n²', '2n − 1'],
    answer: 0,
    explanation: 'T(n) = 2T(n − 1) + 1 với T(1) = 1: chuyển n − 1 đĩa sang cọc trung gian, chuyển đĩa lớn nhất, rồi chuyển n − 1 đĩa lên trên. Giải ra T(n) = 2ⁿ − 1.',
  },
  {
    id: 'T2-04', chapter: 'L2', difficulty: 'medium',
    prompt: 'Với hàm UCLN bên dưới, gọi UCLN(12, 18) thì có thêm bao nhiêu lời gọi đệ quy (không kể lời gọi đầu)?',
    code: GCD_CODE,
    options: ['3', '1', '6', '2'],
    answer: 3,
    explanation: 'UCLN(12, 18) → UCLN(12, 6) → UCLN(6, 6) trả về 6: thêm 2 lời gọi.',
  },
  {
    id: 'T2-05', chapter: 'L2', difficulty: 'medium',
    prompt: 'Hai dãy định nghĩa hỗ tương: X₀ = Y₀ = 1, Xₙ = Xₙ₋₁ + Yₙ₋₁, Yₙ = 2 · Xₙ₋₁ · Yₙ₋₁. X₃ bằng bao nhiêu?',
    options: ['8', '16', '12', '64'],
    answer: 2,
    explanation: 'X₁ = 2, Y₁ = 2; X₂ = 4, Y₂ = 8; X₃ = 4 + 8 = 12 (Y₃ = 2 · 4 · 8 = 64).',
  },
  {
    id: 'T2-06', chapter: 'L2', difficulty: 'medium',
    prompt: 'Thủ tục quay lui bên dưới liệt kê các dãy nhị phân độ dài n = 3 (thử 0 trước rồi 1). Dãy thứ 6 được in ra là?',
    code: BINARY_CODE,
    options: ['101', '110', '100', '011'],
    answer: 0,
    explanation: 'Thứ tự in: 000, 001, 010, 011, 100, 101, 110, 111. Dãy thứ 6 là 101.',
  },
  {
    id: 'T2-07', chapter: 'L2', difficulty: 'medium',
    prompt: 'Trong bài N quân hậu, hai quân ở ô (i1, j1) và (i2, j2) nằm trên cùng một đường chéo khi nào?',
    options: [
      'i1 · j1 = i2 · j2 hoặc i1 / j1 = i2 / j2',
      'i1 + j1 = i2 + j2 hoặc i1 − j1 = i2 − j2',
      'i1 = i2 hoặc j1 = j2 (cùng hàng hoặc cùng cột)',
      '|i1 − i2| + |j1 − j2| = 2 (cách nhau một ô chéo)',
    ],
    answer: 1,
    explanation: 'Trên một đường chéo xuôi, hiệu i − j không đổi; trên một đường chéo ngược, tổng i + j không đổi. Vì vậy lời giải đánh dấu các đường chéo theo tổng và hiệu chỉ số.',
  },
  {
    id: 'T2-08', chapter: 'L2', difficulty: 'hard',
    prompt: 'Với hàm Fib bên dưới (không ghi nhớ), gọi Fib(5) thì Fib(2) được gọi bao nhiêu lần?',
    code: FIB_CODE,
    options: ['2', '5', '1', '3'],
    answer: 3,
    explanation: 'Fib(5) → Fib(4) + Fib(3); Fib(4) → Fib(3) + Fib(2); mỗi Fib(3) → Fib(2) + Fib(1). Fib(2) xuất hiện 1 lần trong Fib(4) và 1 lần trong mỗi Fib(3) (có 2 lần Fib(3)): tổng 3. Bài toán con lặp lại như vậy là lý do cần quy hoạch động.',
  },
  {
    id: 'T2-09', chapter: 'L2', difficulty: 'hard',
    prompt: 'Liệt kê các hoán vị của 1, 2, 3, 4 bằng quay lui (mỗi vị trí thử số nhỏ chưa dùng trước). Hoán vị thứ 10 là?',
    options: ['2314', '2413', '2341', '3124'],
    answer: 2,
    explanation: 'Sáu hoán vị đầu bắt đầu bằng 1. Tiếp theo: 2134 (7), 2143 (8), 2314 (9), 2341 (10).',
  },
  {
    id: 'T2-10', chapter: 'L2', difficulty: 'hard',
    prompt: 'Liệt kê các tổ hợp chập 3 của {1, 2, 3, 4, 5} theo thứ tự tăng x1 < x2 < x3. Tổ hợp thứ 7 là?',
    options: ['235', '234', '145', '245'],
    answer: 1,
    explanation: 'Thứ tự: 123, 124, 125, 134, 135, 145, 234, 235, 245, 345. Tổ hợp thứ 7 là 234.',
  },
  {
    id: 'T2-11', chapter: 'L2', difficulty: 'hard',
    prompt: 'Có bao nhiêu cách xếp 6 quân hậu trên bàn cờ 6×6 sao cho không quân nào ăn được quân nào?',
    options: ['6', '10', '0', '4'],
    answer: 3,
    explanation: 'Quay lui duyệt hết cho đúng 4 cách (bàn 4×4 có 2 cách, bàn 8×8 có 92 cách).',
  },
];

// L3.1: Quy hoạch động
const L31: TheoryQuestion[] = [
  {
    id: 'T31-01', chapter: 'L3.1', difficulty: 'easy',
    prompt: 'Hai tính chất của bài toán để có thể giải bằng quy hoạch động là?',
    options: [
      'Dữ liệu vào đã sắp xếp và không có phần tử trùng',
      'Bài toán con gối nhau và cấu trúc con tối ưu',
      'Có thể chia đôi dữ liệu rồi trộn kết quả lại',
      'Mỗi bước chỉ cần chọn phương án tốt nhất tại chỗ',
    ],
    answer: 1,
    explanation: 'Bài toán con gối nhau: cùng một bài toán con được dùng nhiều lần nên đáng lưu lại. Cấu trúc con tối ưu: nghiệm tối ưu được ghép từ nghiệm tối ưu của bài toán con.',
  },
  {
    id: 'T31-02', chapter: 'L3.1', difficulty: 'easy',
    prompt: 'Kỹ thuật top-down có ghi nhớ (memoization) khác đệ quy thuần ở điểm nào?',
    options: [
      'Không dùng bất kỳ lời gọi đệ quy nào',
      'Luôn tính bảng từ nhỏ đến lớn bằng vòng lặp',
      'Lưu kết quả bài toán con để không tính lại',
      'Chỉ dùng được cho bài toán có đúng một tham số',
    ],
    answer: 2,
    explanation: 'Vẫn gọi đệ quy như cũ, nhưng trước khi tính thì tra bảng nhớ. Bài toán con nào đã tính thì trả kết quả ngay.',
  },
  {
    id: 'T31-03', chapter: 'L3.1', difficulty: 'easy',
    prompt: 'Tính số Fibonacci f(n) bằng bảng từ dưới lên (bottom-up) có độ phức tạp thời gian là?',
    options: ['O(n)', 'O(2ⁿ)', 'O(n²)', 'O(log n)'],
    answer: 0,
    explanation: 'Mỗi f(i) với i = 3..n được tính đúng một lần bằng một phép cộng từ hai ô trước: O(n). Đệ quy thuần mới là hàm mũ.',
  },
  {
    id: 'T31-04', chapter: 'L3.1', difficulty: 'medium',
    prompt: 'Có bao nhiêu cách phân tích số 5 thành tổng các số nguyên dương (không phân biệt thứ tự)?',
    options: ['5', '6', '16', '7'],
    answer: 3,
    explanation: '5, 4+1, 3+2, 3+1+1, 2+2+1, 2+1+1+1, 1+1+1+1+1: tổng cộng 7 cách.',
  },
  {
    id: 'T31-05', chapter: 'L3.1', difficulty: 'medium',
    prompt: 'Gọi f(m, v) là số cách phân tích v thành tổng các số nguyên dương không vượt quá m. Công thức đúng khi v ≥ m là?',
    options: [
      'f(m − 1, v) + f(m − 1, v − m)',
      'f(m, v − 1) + f(m − 1, v)',
      'f(m − 1, v − m) + 1',
      'f(m − 1, v) + f(m, v − m)',
    ],
    answer: 3,
    explanation: 'Chia làm hai loại: không dùng số m (f(m − 1, v)) và có dùng ít nhất một số m (bớt một số m, còn f(m, v − m) vì m vẫn được dùng tiếp).',
  },
  {
    id: 'T31-06', chapter: 'L3.1', difficulty: 'medium',
    prompt: 'Độ dài dãy con tăng dài nhất (tăng nghiêm ngặt) của A = [1, 3, 6, 2, 7, 8, 5, 4, 9] là?',
    options: ['5', '6', '7', '4'],
    answer: 1,
    explanation: 'Ví dụ 1, 3, 6, 7, 8, 9 có độ dài 6; bảng QHĐ L[i] = 1 + max L[j] (j < i, A[j] < A[i]) cho giá trị lớn nhất bằng 6.',
  },
  {
    id: 'T31-07', chapter: 'L3.1', difficulty: 'medium',
    prompt: 'Ba lô 0/1: sức chứa M = 20, W = [10, 5, 8, 4, 12, 8], V = [12, 14, 10, 12, 6, 15]. Tổng giá trị lớn nhất là?',
    options: ['41', '39', '43', '36'],
    answer: 0,
    explanation: 'Lấy các gói 2, 4, 6: trọng lượng 5 + 4 + 8 = 17 ≤ 20, giá trị 14 + 12 + 15 = 41. Không tổ hợp nào hợp lệ cho giá trị lớn hơn.',
  },
  {
    id: 'T31-08', chapter: 'L3.1', difficulty: 'medium',
    prompt: 'Trong cài đặt top-down có ghi nhớ, vì sao nên khởi tạo bảng nhớ bằng −1 thay vì 0?',
    options: [
      'Vì giá trị −1 giúp vòng lặp tính bảng chạy nhanh hơn',
      'Vì mảng toàn cục trong C++ mặc định mang giá trị −1',
      'Để phân biệt "chưa tính" với kết quả bằng 0',
      'Vì dùng 0 thì lời gọi đệ quy sẽ không bao giờ dừng',
    ],
    answer: 2,
    explanation: 'Nhiều trạng thái có kết quả đúng bằng 0 (ví dụ số cách phân tích bằng 0). Nếu dùng 0 làm dấu "chưa tính" thì các trạng thái đó bị tính lại mãi.',
  },
  {
    id: 'T31-09', chapter: 'L3.1', difficulty: 'hard',
    prompt: 'Độ dài xâu con chung dài nhất (LCS) của X = AB1CD2EF3 và Y = ABCDEF123 là?',
    options: ['7', '6', '8', '9'],
    answer: 0,
    explanation: 'Một LCS là ABCDEF3 (độ dài 7). Bảng QHĐ: L[i][j] = L[i−1][j−1] + 1 nếu xᵢ = yⱼ, ngược lại max(L[i−1][j], L[i][j−1]).',
  },
  {
    id: 'T31-10', chapter: 'L3.1', difficulty: 'hard',
    prompt: 'Giải ba lô 0/1 (n gói, sức chứa nguyên M) bằng bảng QHĐ có độ phức tạp thời gian là?',
    options: ['O(2ⁿ)', 'O(n log n)', 'O(n · M)', 'O(n + M)'],
    answer: 2,
    explanation: 'Bảng có (n + 1) × (M + 1) ô, mỗi ô tính trong O(1) từ hàng trước. Duyệt mọi tập con mới là O(2ⁿ).',
  },
  {
    id: 'T31-11', chapter: 'L3.1', difficulty: 'hard',
    prompt: 'Có bao nhiêu cách phân tích số 6 thành tổng các số nguyên dương (không phân biệt thứ tự)?',
    options: ['10', '11', '13', '7'],
    answer: 1,
    explanation: 'f(6, 6) = 11: 6, 5+1, 4+2, 4+1+1, 3+3, 3+2+1, 3+1+1+1, 2+2+2, 2+2+1+1, 2+1+1+1+1, 1+1+1+1+1+1.',
  },
];

// L3.2: Tham lam
const L32: TheoryQuestion[] = [
  {
    id: 'T32-01', chapter: 'L3.2', difficulty: 'easy',
    prompt: 'Thuật toán tham lam ra quyết định thế nào ở mỗi bước?',
    options: [
      'Chọn cái tốt nhất lúc đó, không quay lại sửa',
      'Thử mọi phương án rồi chọn phương án tốt nhất',
      'Chia bài toán làm hai nửa rồi trộn kết quả',
      'Lưu kết quả các bài toán con vào một bảng',
    ],
    answer: 0,
    explanation: 'Tham lam chọn phương án có lợi nhất tại thời điểm hiện tại và không xét lại. Nhanh, nhưng chỉ đúng với một số bài toán.',
  },
  {
    id: 'T32-02', chapter: 'L3.2', difficulty: 'easy',
    prompt: 'Đổi 870 won bằng các xu 500, 100, 50, 10 (không giới hạn số lượng) theo cách tham lam cần bao nhiêu xu?',
    options: ['6', '8', '5', '7'],
    answer: 3,
    explanation: '500 + 100 + 100 + 100 + 50 + 10 + 10 = 870: 7 xu. Với hệ xu này, tham lam cho kết quả tối ưu.',
  },
  {
    id: 'T32-03', chapter: 'L3.2', difficulty: 'easy',
    prompt: 'Chọn nhiều cuộc họp không chồng nhau nhất trong một phòng: tham lam sắp các cuộc họp theo tiêu chí nào?',
    options: [
      'Thời điểm bắt đầu tăng dần',
      'Thời điểm kết thúc tăng dần',
      'Thời lượng cuộc họp tăng dần',
      'Thời điểm kết thúc giảm dần',
    ],
    answer: 1,
    explanation: 'Chọn cuộc họp kết thúc sớm nhất để phòng trống sớm nhất cho các cuộc sau. Sắp theo giờ bắt đầu hoặc thời lượng đều có phản ví dụ.',
  },
  {
    id: 'T32-04', chapter: 'L3.2', difficulty: 'medium',
    prompt: 'Với các xu [500, 400, 100, 50, 10], tham lam đổi 800 cho kết quả nào?',
    options: [
      '400, 400 (2 xu), đúng bằng phương án tối ưu',
      '500, 100, 100, 100 (4 xu), đây cũng là tối ưu',
      '500, 100, 100, 100 (4 xu), tối ưu chỉ cần 2 xu',
      '500, 200, 100 (3 xu), tối ưu cần 2 xu',
    ],
    answer: 2,
    explanation: 'Tham lam lấy 500 trước, còn 300 = 3 × 100: 4 xu. Phương án tối ưu là 400 + 400 (2 xu), nên tham lam không tối ưu với hệ xu này.',
  },
  {
    id: 'T32-05', chapter: 'L3.2', difficulty: 'medium',
    prompt: 'start = [1, 3, 2, 0, 5, 8, 5], finish = [2, 4, 5, 6, 6, 9, 9]. Thuật toán chọn hoạt động chọn được tối đa bao nhiêu cuộc họp?',
    options: ['4', '3', '5', '2'],
    answer: 0,
    explanation: 'Theo giờ kết thúc: chọn 0 (1–2), 1 (3–4), 4 (5–6), 5 (8–9). Tổng 4 cuộc họp: ID 0, 1, 4, 5.',
  },
  {
    id: 'T32-06', chapter: 'L3.2', difficulty: 'medium',
    prompt: 'start = [1, 5, 2, 1, 2, 4, 6, 2, 4, 7], finish = [4, 8, 5, 6, 6, 7, 9, 7, 6, 11]. Thuật toán chọn hoạt động chọn được bao nhiêu hoạt động (được bắt đầu đúng lúc hoạt động trước kết thúc)?',
    options: ['4', '2', '5', '3'],
    answer: 3,
    explanation: 'Theo giờ kết thúc: chọn 0 (1–4), rồi 8 (4–6), rồi 6 (6–9). Hoạt động 9 bắt đầu lúc 7 < 9 nên bị loại: tổng 3.',
  },
  {
    id: 'T32-07', chapter: 'L3.2', difficulty: 'medium',
    prompt: 'Tham lam theo tỉ lệ giá trị / trọng lượng cho kết quả tối ưu với loại ba lô nào?',
    options: [
      'Ba lô 0/1 (mỗi đồ vật lấy nguyên hoặc bỏ qua)',
      'Ba lô phân số (được lấy một phần đồ vật)',
      'Cả hai loại ba lô',
      'Không loại ba lô nào',
    ],
    answer: 1,
    explanation: 'Ba lô phân số lấy dần đồ vật có tỉ lệ cao nhất, phần cuối lấy một phần: tối ưu. Với ba lô 0/1 cách này có thể sai, phải dùng quy hoạch động.',
  },
  {
    id: 'T32-08', chapter: 'L3.2', difficulty: 'hard',
    prompt: 'Ví chỉ có các xu 500, 100, 50, 50, 50, 10, 10. Cần trả đúng 710 bằng ít xu nhất. Cần bao nhiêu xu?',
    options: ['4', '6', '5', '7'],
    answer: 2,
    explanation: '500 + 100 + 50 + 50 + 10 = 710: 5 xu. Không dùng xu 100 thì tối đa chỉ được 500 + 150 + 20 = 670 < 710, nên không có cách nào ít xu hơn.',
  },
  {
    id: 'T32-09', chapter: 'L3.2', difficulty: 'hard',
    prompt: 'Cách thuyết phục nhất để chứng minh một chiến lược tham lam là SAI là?',
    options: [
      'Chạy thử trên thật nhiều bộ dữ liệu ngẫu nhiên',
      'Đưa ra một phản ví dụ cụ thể',
      'Đo thời gian chạy với n rất lớn',
      'Chứng minh bằng quy nạp theo số bước',
    ],
    answer: 1,
    explanation: 'Chỉ cần một dữ liệu vào mà tham lam cho kết quả kém hơn tối ưu (như đổi 800 với xu 400) là đủ bác bỏ. Chạy thử nhiều mà không thấy sai cũng không chứng minh được là đúng.',
  },
  {
    id: 'T32-10', chapter: 'L3.2', difficulty: 'hard',
    prompt: 'Đổi 10352 bằng các mệnh giá [500, 200, 100, 50, 20, 10, 5, 2, 1] theo tham lam. Tổng số tờ/xu là bao nhiêu?',
    options: ['23', '25', '24', '20'],
    answer: 2,
    explanation: '20 × 500 = 10000, còn 352 = 200 + 100 + 50 + 2: thêm 4 tờ. Tổng 24.',
  },
];

// L4: Danh sách liên kết
const L4: TheoryQuestion[] = [
  {
    id: 'T4-01', chapter: 'L4', difficulty: 'easy',
    prompt: 'Mỗi nút của danh sách liên kết đơn gồm những gì?',
    options: [
      'Dữ liệu và chỉ số của nút trong mảng',
      'Dữ liệu, con trỏ tới nút trước và nút sau',
      'Chỉ một con trỏ tới nút đầu danh sách',
      'Dữ liệu và con trỏ tới nút kế tiếp',
    ],
    answer: 3,
    explanation: 'Nút DSLK đơn có phần dữ liệu và pNext. Có thêm pPrev là DSLK đôi.',
  },
  {
    id: 'T4-02', chapter: 'L4', difficulty: 'easy',
    prompt: 'Truy cập phần tử thứ k của DSLK đơn (chỉ biết pHead) có độ phức tạp là?',
    options: ['O(k)', 'O(1)', 'O(log k)', 'O(k²)'],
    answer: 0,
    explanation: 'Phải đi theo pNext từ đầu qua k nút. Mảng mới truy cập theo chỉ số trong O(1).',
  },
  {
    id: 'T4-03', chapter: 'L4', difficulty: 'easy',
    prompt: 'Thêm một nút vào đầu DSLK đơn có độ phức tạp là?',
    options: ['O(n)', 'O(log n)', 'O(1)', 'O(n²)'],
    answer: 2,
    explanation: 'Chỉ cần gán p->pNext = pHead rồi pHead = p, không phụ thuộc số nút.',
  },
  {
    id: 'T4-04', chapter: 'L4', difficulty: 'medium',
    prompt: 'Thứ tự lệnh đúng để thêm nút p vào đầu một DSLK đơn khác rỗng là?',
    options: [
      'pHead = p; rồi p->pNext = pHead;',
      'p->pNext = pHead; rồi pHead = p;',
      'pHead->pNext = p; rồi pHead = p;',
      'p->pNext = pTail; rồi pHead = p;',
    ],
    answer: 1,
    explanation: 'Phải nối p vào nút đầu cũ trước. Nếu gán pHead = p trước thì p->pNext = pHead làm p trỏ vào chính nó và mất cả danh sách cũ.',
  },
  {
    id: 'T4-05', chapter: 'L4', difficulty: 'medium',
    prompt: 'Vì sao cấu trúc List nên lưu thêm con trỏ pTail?',
    options: [
      'Để xóa nút cuối trong O(1) mà không cần duyệt từ đầu',
      'Để duyệt danh sách theo chiều ngược lại',
      'Để tiết kiệm bộ nhớ cho mỗi nút',
      'Để thêm vào cuối trong O(1) thay vì duyệt O(n)',
    ],
    answer: 3,
    explanation: 'Có pTail thì thêm cuối chỉ cần pTail->pNext = p; pTail = p. Xóa nút cuối vẫn phải tìm nút đứng trước nó nên vẫn O(n) với DSLK đơn.',
  },
  {
    id: 'T4-06', chapter: 'L4', difficulty: 'medium',
    prompt: 'Trong hàm XoaSau bên dưới, nếu p đang là nút cuối thì tại (*) cần lệnh gì?',
    code: DELETE_AFTER_CODE,
    options: ['l.pTail = q;', 'l.pHead = q;', 'q->pNext = p;', 'l.pTail = p->pNext;'],
    answer: 0,
    explanation: 'Sau khi xóa p, q trở thành nút cuối nên phải cập nhật pTail = q. p->pNext lúc này là nullptr.',
  },
  {
    id: 'T4-07', chapter: 'L4', difficulty: 'medium',
    prompt: 'Chạy đoạn code bên dưới trên danh sách 1 → 2 → 3 → 4 → 5. Khi vòng lặp dừng, slow trỏ vào nút có giá trị nào?',
    code: SLOW_FAST_CODE,
    options: ['2', '3', '4', '5'],
    answer: 1,
    explanation: 'fast đi 1 → 3 → 5, slow đi 1 → 2 → 3. fast->pNext là nullptr nên dừng; slow ở nút giữa (3).',
  },
  {
    id: 'T4-08', chapter: 'L4', difficulty: 'hard',
    prompt: 'Xóa nút p nằm giữa một DSLK đôi. Hai lệnh nối lại đúng (trước khi delete p) là?',
    options: [
      'p->pPrev->pNext = p->pPrev; p->pNext->pPrev = p->pNext;',
      'p->pNext->pNext = p->pPrev; p->pPrev->pPrev = p->pNext;',
      'p->pPrev->pNext = p->pNext; p->pNext->pPrev = p->pPrev;',
      'p->pPrev = p->pNext; p->pNext = p->pPrev;',
    ],
    answer: 2,
    explanation: 'Nút trước p phải trỏ tới nút sau p, và nút sau p phải trỏ ngược về nút trước p. Lệnh cuối chỉ đổi con trỏ của chính p nên danh sách vẫn đi qua p.',
  },
  {
    id: 'T4-09', chapter: 'L4', difficulty: 'hard',
    prompt: 'Duyệt một DSLK vòng (nút cuối trỏ về nút đầu) bắt đầu từ pHead. Điều kiện dừng đúng là?',
    options: [
      'Khi p == nullptr như danh sách đơn',
      'Khi p quay lại đúng nút pHead',
      'Khi p->pNext == nullptr (nút cuối)',
      'Khi đã đi đủ 2n bước từ pHead',
    ],
    answer: 1,
    explanation: 'Danh sách vòng không có nullptr, nên dừng khi đã đi một vòng và gặp lại pHead (thường dùng vòng do … while).',
  },
  {
    id: 'T4-10', chapter: 'L4', difficulty: 'hard',
    prompt: 'Sau đoạn code bên dưới, đi theo pNext từ pHead sẽ in ra dãy nào?',
    code: SKIP_DELETE_CODE,
    options: ['2 → 4', '1 → 2', '1 → 3', '1 → 3 → 4'],
    answer: 2,
    explanation: 'p = 1: xóa 2, nối 1 → 3, p = 3. p = 3: xóa 4, nối 3 → nullptr, p = nullptr. Còn lại 1 → 3.',
  },
];

// L5: Stack & Queue
const L5: TheoryQuestion[] = [
  {
    id: 'T5-01', chapter: 'L5', difficulty: 'easy',
    prompt: 'Stack hoạt động theo nguyên tắc nào?',
    options: [
      'FIFO: vào trước ra trước',
      'Phần tử nhỏ nhất ra trước',
      'Lấy ra ngẫu nhiên một phần tử',
      'LIFO: vào sau ra trước',
    ],
    answer: 3,
    explanation: 'Stack chỉ thêm và lấy ở đỉnh, nên phần tử vào sau cùng ra trước. FIFO là hàng đợi.',
  },
  {
    id: 'T5-02', chapter: 'L5', difficulty: 'easy',
    prompt: 'Thực hiện push 5, push 3, push 2, pop, pop, push 4 trên stack rỗng. Phần tử ở đỉnh stack lúc cuối là?',
    options: ['5', '2', '4', '3'],
    answer: 2,
    explanation: 'Sau ba lần push: 5, 3, 2 (đỉnh là 2). Hai lần pop lấy ra 2 rồi 3. push 4: stack còn 5, 4 với đỉnh là 4.',
  },
  {
    id: 'T5-03', chapter: 'L5', difficulty: 'easy',
    prompt: 'Kiểm tra dãy ngoặc như "([]{})" có hợp lệ hay không thường dùng cấu trúc dữ liệu nào?',
    options: ['Queue', 'Stack', 'Hàng đợi ưu tiên', 'Bảng băm'],
    answer: 1,
    explanation: 'Gặp ngoặc mở thì push, gặp ngoặc đóng thì pop và so khớp loại ngoặc. Ngoặc mở sau cùng phải được đóng trước, đúng tính chất LIFO.',
  },
  {
    id: 'T5-04', chapter: 'L5', difficulty: 'medium',
    prompt: 'Thực hiện enqueue 5, enqueue 3, enqueue 2, dequeue, dequeue, enqueue 4 trên hàng đợi rỗng. Phần tử ở đầu hàng đợi lúc cuối là?',
    options: ['2', '5', '4', '3'],
    answer: 0,
    explanation: 'Hai lần dequeue lấy ra 5 rồi 3 (vào trước ra trước). Hàng đợi còn 2, 4 với 2 ở đầu.',
  },
  {
    id: 'T5-05', chapter: 'L5', difficulty: 'medium',
    prompt: 'Đổi 46 từ cơ số 10 sang cơ số 2 bằng stack (push các số dư, rồi pop để in). Kết quả là?',
    options: ['011101', '111010', '101110', '101101'],
    answer: 2,
    explanation: 'Các số dư khi chia liên tiếp cho 2: 0, 1, 1, 1, 0, 1. Pop theo thứ tự ngược: 101110.',
  },
  {
    id: 'T5-06', chapter: 'L5', difficulty: 'medium',
    prompt: 'Biểu thức hậu tố (postfix) của A * (B + C) là?',
    options: ['A B * C +', 'A B C + *', 'A B C * +', '* A + B C'],
    answer: 1,
    explanation: 'Phép cộng trong ngoặc làm trước: B C +, rồi nhân với A: A B C + *. "A B * C +" là của A * B + C; "* A + B C" là dạng tiền tố.',
  },
  {
    id: 'T5-07', chapter: 'L5', difficulty: 'medium',
    prompt: 'Tính giá trị biểu thức hậu tố 2 3 4 + 5 6 − − * bằng stack.',
    options: ['12', '−16', '4', '16'],
    answer: 3,
    explanation: '3 4 + = 7; 5 6 − = −1; 7 − (−1) = 8; 2 * 8 = 16. Mỗi toán tử lấy hai phần tử: phần tử pop sau là toán hạng bên trái.',
  },
  {
    id: 'T5-08', chapter: 'L5', difficulty: 'medium',
    prompt: 'Hàng đợi vòng cài bằng mảng 5 ô (chỉ số 0..4), rear là ô chứa phần tử cuối và tăng theo rear = (rear + 1) % 5. Đang có rear = 4, hàng chưa đầy. Phần tử mới được đặt vào ô nào?',
    options: ['0', '5', '1', '3'],
    answer: 0,
    explanation: '(4 + 1) % 5 = 0: rear quay vòng về đầu mảng, tận dụng các ô đã được dequeue.',
  },
  {
    id: 'T5-09', chapter: 'L5', difficulty: 'medium',
    prompt: 'Khi khử đệ quy quick sort bằng stack, stack lưu thông tin gì?',
    options: [
      'Giá trị chốt của mọi lần phân hoạch đã làm',
      'Toàn bộ mảng sau mỗi lần phân hoạch xong',
      'Cặp chỉ số (l, r) của đoạn chưa sắp',
      'Chỉ số các phần tử đã nằm đúng vị trí cuối',
    ],
    answer: 2,
    explanation: 'Mỗi phần tử stack là một đoạn [l, r] cần sắp. Lấy một đoạn ra, phân hoạch, rồi push hai đoạn con, thay cho hai lời gọi đệ quy.',
  },
  {
    id: 'T5-10', chapter: 'L5', difficulty: 'hard',
    prompt: 'Chuyển biểu thức trung tố (A + B * C) / (D − (E − F)) sang hậu tố.',
    options: ['A B + C * D E F − − /', 'A B C * + D E − F − /', 'A B C + * D E F − − /', 'A B C * + D E F − − /'],
    answer: 3,
    explanation: 'Tử số: A + B * C → A B C * +. Mẫu số: D − (E − F) → D E F − −. Cuối cùng là phép chia: A B C * + D E F − − /.',
  },
  {
    id: 'T5-11', chapter: 'L5', difficulty: 'hard',
    prompt: 'Chuyển A + (B * C − (D / E ^ F) * G) * H sang hậu tố (^ có độ ưu tiên cao nhất).',
    options: [
      'A B C * D E / F ^ G * − H * +',
      'A B C * D E F ^ / G * − H * +',
      'A B C D E F ^ / G * * − H * +',
      'A B C * D E F ^ / − G * H * +',
    ],
    answer: 1,
    explanation: 'E ^ F làm trước, rồi D / (E ^ F) → D E F ^ /, nhân G → … G *, lấy B C * trừ đi → B C * D E F ^ / G * −, nhân H rồi cộng A.',
  },
  {
    id: 'T5-12', chapter: 'L5', difficulty: 'hard',
    prompt: 'Biểu thức tiền tố (prefix) của A − (B − (C − D)) là?',
    options: ['− A − B − C D', '− − − A B C D', 'A B C D − − −', '− A B − C − D'],
    answer: 0,
    explanation: 'Tiền tố đặt toán tử trước hai toán hạng: C − D → − C D; B − (…) → − B − C D; A − (…) → − A − B − C D. "− − − A B C D" là của A − B − C − D.',
  },
];

// L6: Cây
const L6: TheoryQuestion[] = [
  {
    id: 'T6-01', chapter: 'L6', difficulty: 'easy',
    prompt: 'Nút không có con nào trong cây được gọi là?',
    options: ['Nút gốc', 'Nút nhánh', 'Nút lá', 'Nút cha'],
    answer: 2,
    explanation: 'Nút lá có bậc 0. Nút gốc là nút không có cha; nút nhánh là nút trong, có ít nhất một con.',
  },
  {
    id: 'T6-02', chapter: 'L6', difficulty: 'easy',
    prompt: 'Duyệt trung tự (LNR) một cây nhị phân tìm kiếm cho các khóa theo thứ tự nào?',
    options: ['Giảm dần', 'Theo từng mức từ trên xuống', 'Theo thứ tự đã chèn vào cây', 'Tăng dần'],
    answer: 3,
    explanation: 'Với mọi nút: các khóa bên trái nhỏ hơn, bên phải lớn hơn. Duyệt trái, gốc, phải nên ra dãy tăng dần.',
  },
  {
    id: 'T6-03', chapter: 'L6', difficulty: 'easy',
    prompt: 'Cây nhị phân cài bằng mảng với gốc ở chỉ số 0: con trái của nút i nằm ở chỉ số nào?',
    options: ['2i', '2i + 1', 'i + 1', '(i − 1) / 2'],
    answer: 1,
    explanation: 'Con trái ở 2i + 1, con phải ở 2i + 2, cha ở (i − 1) / 2 (chia nguyên).',
  },
  {
    id: 'T6-04', chapter: 'L6', difficulty: 'medium',
    prompt: 'Chèn lần lượt 4, 6, 1, 2, 5, 7, 3 vào BST rỗng. Chiều cao của cây (cây một nút cao 0) là?',
    options: ['3', '2', '4', '6'],
    answer: 0,
    explanation: 'Gốc 4; 1 bên trái, 2 là con phải của 1, 3 là con phải của 2. Đường dài nhất 4 → 1 → 2 → 3 có 3 cạnh.',
  },
  {
    id: 'T6-05', chapter: 'L6', difficulty: 'medium',
    prompt: 'Chèn lần lượt 30, 12, 17, 49, 22, 65, 51, 56, 70, 68 vào BST rỗng. Nút cha của 68 là?',
    options: ['65', '56', '51', '70'],
    answer: 3,
    explanation: '68 > 30 sang phải, > 49 sang phải, > 65 sang phải, < 70 sang trái: 68 là con trái của 70.',
  },
  {
    id: 'T6-06', chapter: 'L6', difficulty: 'medium',
    prompt: 'Khi xóa một nút có hai con trong BST, nút thế mạng thường được chọn là?',
    options: [
      'Nút trái nhất của cây con phải',
      'Con trái trực tiếp của nút bị xóa',
      'Nút lá sâu nhất trong toàn bộ cây',
      'Nút gốc của cây con bên trái',
    ],
    answer: 0,
    explanation: 'Nút trái nhất của cây con phải là khóa nhỏ nhất lớn hơn nút bị xóa, nên đặt vào chỗ đó vẫn giữ tính chất BST. Cũng có thể dùng nút phải nhất của cây con trái.',
  },
  {
    id: 'T6-07', chapter: 'L6', difficulty: 'medium',
    prompt: 'Tính giá trị của cây biểu thức (3 + 1) * 3 / (9 − 5 + 2) − (3 * (7 − 4) + 6) bằng duyệt hậu tự.',
    options: ['13', '−11', '−13', '2'],
    answer: 2,
    explanation: '(3 + 1) * 3 / (9 − 5 + 2) = 12 / 6 = 2; 3 * (7 − 4) + 6 = 15; 2 − 15 = −13.',
  },
  {
    id: 'T6-08', chapter: 'L6', difficulty: 'hard',
    prompt: 'Một cây nhị phân có duyệt tiền tự NLR = A B D E C F và trung tự LNR = D B E A F C. Duyệt hậu tự LRN là?',
    options: ['D E B C F A', 'D E B F C A', 'E D B F C A', 'D B E F C A'],
    answer: 1,
    explanation: 'Gốc A (đầu NLR). Trong LNR: D B E bên trái, F C bên phải. Cây trái gốc B với con D, E; cây phải gốc C với con trái F. LRN: D E B F C A.',
  },
  {
    id: 'T6-09', chapter: 'L6', difficulty: 'hard',
    prompt: 'Chèn 1, 2, 3, 4, 5 theo đúng thứ tự vào BST rỗng. Tìm kiếm trên cây này tốn bao nhiêu trong trường hợp xấu nhất?',
    options: [
      'O(log n), vì BST luôn cân bằng',
      'O(n), vì cây lệch thành một đường thẳng',
      'O(1), vì các khóa đã được sắp xếp',
      'O(n log n), vì mỗi mức phải duyệt lại mọi nút',
    ],
    answer: 1,
    explanation: 'Mỗi khóa mới đều lớn hơn mọi khóa cũ nên luôn sang phải: cây cao n − 1, giống một danh sách liên kết.',
  },
  {
    id: 'T6-10', chapter: 'L6', difficulty: 'hard',
    prompt: 'Một cây nhị phân có 10 nút lá và mọi nút trong đều có đúng 2 con. Cây có bao nhiêu nút?',
    options: ['20', '10', '19', '21'],
    answer: 2,
    explanation: 'Cây nhị phân đầy đủ có số nút trong = số lá − 1 = 9. Tổng 10 + 9 = 19.',
  },
  {
    id: 'T6-11', chapter: 'L6', difficulty: 'hard',
    prompt: 'Với BST tạo từ 30, 12, 17, 49, 22, 65, 51, 56, 70, 68, xóa nút 49 (thế bằng nút trái nhất của cây con phải). Khóa nào thay vào vị trí của 49?',
    options: ['65', '22', '56', '51'],
    answer: 3,
    explanation: 'Cây con phải của 49 có gốc 65; đi trái hết cỡ được 51 (51 không có con trái). 51 thay chỗ 49, còn 56 (con phải của 51) nối lên làm con trái của 65.',
  },
];

// L7: Sắp xếp cơ bản
const L7: TheoryQuestion[] = [
  {
    id: 'T7-01', chapter: 'L7', difficulty: 'easy',
    prompt: 'Selection sort làm gì ở mỗi lượt?',
    options: [
      'Chọn phần tử nhỏ nhất đoạn chưa sắp, đổi lên đầu',
      'Chèn phần tử kế tiếp vào đúng chỗ trong đoạn đã sắp',
      'Đổi chỗ hai phần tử kề nhau nếu sai thứ tự',
      'Đếm số lần xuất hiện của mỗi giá trị',
    ],
    answer: 0,
    explanation: 'Sau lượt i, a[0..i] là i + 1 phần tử nhỏ nhất đã đúng vị trí. Chèn là insertion sort, đổi kề nhau là bubble sort.',
  },
  {
    id: 'T7-02', chapter: 'L7', difficulty: 'easy',
    prompt: 'Độ phức tạp thời gian xấu nhất của insertion sort là?',
    options: ['O(n log n)', 'O(n)', 'O(n²)', 'O(log n)'],
    answer: 2,
    explanation: 'Dãy giảm dần: phần tử thứ i phải dịch qua cả i phần tử trước nó, tổng 1 + 2 + … + (n − 1) = O(n²).',
  },
  {
    id: 'T7-03', chapter: 'L7', difficulty: 'easy',
    prompt: 'Insertion sort chạy nhanh nhất, O(n), khi dữ liệu vào là?',
    options: [
      'Dãy được sắp xếp giảm dần',
      'Dãy ngẫu nhiên',
      'Dãy có mọi phần tử đôi một khác nhau',
      'Dãy đã được sắp xếp tăng dần',
    ],
    answer: 3,
    explanation: 'Mỗi phần tử chỉ so sánh một lần với phần tử ngay trước rồi đứng yên: n − 1 phép so sánh.',
  },
  {
    id: 'T7-04', chapter: 'L7', difficulty: 'medium',
    prompt: 'Selection sort trên A = [12, 2, 8, 5, 1, 6, 4, 15]. Dãy sau 3 lượt đầu (i = 0, 1, 2) là?',
    options: [
      '[1, 2, 4, 5, 6, 8, 12, 15]',
      '[1, 2, 4, 5, 12, 6, 8, 15]',
      '[1, 2, 8, 5, 12, 6, 4, 15]',
      '[1, 2, 4, 8, 5, 12, 6, 15]',
    ],
    answer: 1,
    explanation: 'i = 0: đổi 12 với 1. i = 1: 2 đã nhỏ nhất, giữ nguyên. i = 2: nhỏ nhất của [8, 5, 12, 6, 4, 15] là 4, đổi với 8.',
  },
  {
    id: 'T7-05', chapter: 'L7', difficulty: 'medium',
    prompt: 'Với đoạn interchange sort (đổi chỗ trực tiếp) bên dưới, sắp A = [9, 7, 4, 5, 8] thực hiện bao nhiêu lần đổi chỗ?',
    code: INTERCHANGE_CODE,
    options: ['6', '4', '5', '10'],
    answer: 0,
    explanation: 'i = 0: đổi với 7 rồi với 4 (2 lần). i = 1: [4, 9, 7, 5, 8] đổi với 7 rồi 5 (2 lần). i = 2: đổi 9 với 7 (1). i = 3: đổi 9 với 8 (1). Tổng 6.',
  },
  {
    id: 'T7-06', chapter: 'L7', difficulty: 'medium',
    prompt: 'Với đoạn bubble sort bên dưới (j chạy từ cuối về), dãy A = [9, 7, 4, 3, 5] sau lượt đầu tiên (i = 0) là?',
    code: BUBBLE_L7_CODE,
    options: ['[7, 4, 3, 5, 9]', '[3, 4, 5, 7, 9]', '[3, 9, 7, 4, 5]', '[9, 7, 3, 4, 5]'],
    answer: 2,
    explanation: 'j = 4: 5 không nhỏ hơn 3. j = 3: đổi 3 và 4. j = 2: đổi 3 và 7. j = 1: đổi 3 và 9. Phần tử nhỏ nhất "nổi" lên đầu: [3, 9, 7, 4, 5]. [7, 4, 3, 5, 9] là kiểu đẩy lớn nhất về cuối.',
  },
  {
    id: 'T7-07', chapter: 'L7', difficulty: 'medium',
    prompt: 'Với đoạn insertion sort bên dưới, dãy A = [9, 7, 4, 3, 5] sau khi xử lý xong i = 2 là?',
    code: INSERTION_CODE,
    options: ['[7, 9, 4, 3, 5]', '[4, 7, 9, 3, 5]', '[3, 4, 7, 9, 5]', '[4, 9, 7, 3, 5]'],
    answer: 1,
    explanation: 'i = 1: chèn 7 trước 9 → [7, 9, 4, 3, 5]. i = 2: 4 nhỏ hơn 9 và 7 nên dịch cả hai sang phải, đặt 4 ở đầu → [4, 7, 9, 3, 5].',
  },
  {
    id: 'T7-08', chapter: 'L7', difficulty: 'medium',
    prompt: 'Counting sort phù hợp nhất khi nào?',
    options: [
      'Khóa là số thực bất kỳ, độ chính xác cao',
      'Dãy gần như đã sắp, chỉ lệch vài vị trí',
      'Bộ nhớ phụ rất hạn chế, chỉ dùng O(1)',
      'Khóa nguyên trong một khoảng nhỏ',
    ],
    answer: 3,
    explanation: 'Counting sort dùng mảng đếm có kích thước bằng khoảng giá trị k, chạy O(n + k): nhanh khi k nhỏ, nhưng cần bộ nhớ O(k).',
  },
  {
    id: 'T7-09', chapter: 'L7', difficulty: 'hard',
    prompt: 'Selection sort (lượt i tìm chỉ số nhỏ nhất m của a[i..n−1], lấy chỉ số nhỏ nhất nếu trùng; đổi chỗ chỉ khi m ≠ i) trên [9, 7, 4, 4, 8] đổi chỗ bao nhiêu lần?',
    options: ['3', '4', '2', '5'],
    answer: 1,
    explanation: 'i = 0: đổi 9 với 4 → [4, 7, 9, 4, 8]. i = 1: đổi 7 với 4 → [4, 4, 9, 7, 8]. i = 2: đổi 9 với 7. i = 3: đổi 9 với 8. Tổng 4 lần.',
  },
  {
    id: 'T7-10', chapter: 'L7', difficulty: 'hard',
    prompt: 'Trong selection sort, insertion sort và bubble sort (cài đặt như bài giảng), thuật toán nào KHÔNG ổn định?',
    options: ['Insertion sort', 'Bubble sort', 'Cả ba đều ổn định', 'Selection sort'],
    answer: 3,
    explanation: 'Selection sort đổi phần tử nhỏ nhất với a[i] ở xa, có thể đẩy một khóa vượt qua khóa bằng nó (ví dụ [4a, 4b, 1] → [1, 4b, 4a]). Insertion và bubble chỉ đổi khi lớn hơn hẳn nên giữ thứ tự.',
  },
  {
    id: 'T7-11', chapter: 'L7', difficulty: 'hard',
    prompt: 'Với QuickSort chốt giữa bên dưới, gọi QuickSort(a, 0, 7) với a = [12, 2, 8, 5, 1, 6, 4, 15] (chốt x = a[3] = 5). Mảng sau vòng while đầu tiên (trước hai lời gọi đệ quy) là?',
    code: QUICK_MID_CODE,
    options: [
      '[1, 2, 4, 5, 6, 8, 12, 15]',
      '[4, 2, 1, 5, 6, 8, 12, 15]',
      '[4, 2, 1, 5, 8, 6, 12, 15]',
      '[2, 1, 4, 5, 12, 8, 6, 15]',
    ],
    answer: 2,
    explanation: 'Đổi 12 ↔ 4 (i = 0, j = 6), rồi 8 ↔ 1 (i = 2, j = 4), rồi i = j = 3 tự đổi với chính nó. Kết quả [4, 2, 1, 5, 8, 6, 12, 15], j = 2, i = 4; tiếp theo sắp đoạn [0, 2] và [4, 7].',
  },
];

// L8: Merge Sort (Bài 28) & Quick Sort (Bài 29)
const L8: TheoryQuestion[] = [
  {
    id: 'T8-01', chapter: 'L8', difficulty: 'easy',
    prompt: 'Merge sort được xây dựng theo chiến lược thiết kế thuật toán nào?',
    options: [
      'Chia để trị (divide and conquer)',
      'Tham lam (greedy choice)',
      'Quy hoạch động (dynamic programming)',
      'Quay lui (backtracking)',
    ],
    answer: 0,
    explanation: 'Merge sort chia dãy làm hai nửa, sắp xếp đệ quy từng nửa (trị) rồi trộn hai nửa đã sắp (kết hợp).',
  },
  {
    id: 'T8-02', chapter: 'L8', difficulty: 'easy',
    prompt: 'Độ phức tạp thời gian của merge sort trong cả trường hợp tốt nhất, trung bình và xấu nhất là?',
    options: ['O(n²)', 'O(n)', 'O(n) khi dãy đã sắp, O(n²) khi xấu nhất', 'O(n log n)'],
    answer: 3,
    explanation: 'Luôn có khoảng log n tầng chia, mỗi tầng trộn tổng cộng n phần tử, nên là O(n log n) với mọi dữ liệu vào.',
  },
  {
    id: 'T8-03', chapter: 'L8', difficulty: 'easy',
    prompt: 'Merge sort (cài đặt trộn vào mảng phụ) cần bao nhiêu bộ nhớ phụ?',
    options: ['O(1)', 'O(n)', 'O(log n)', 'O(n²)'],
    answer: 1,
    explanation: 'Bước trộn cần một mảng tạm có kích thước bằng đoạn đang trộn, tức O(n) — nhược điểm chính của merge sort so với quick sort.',
  },
  {
    id: 'T8-04', chapter: 'L8', difficulty: 'easy',
    prompt: 'Hàm mergesort đệ quy dừng chia khi nào?',
    options: [
      'Khi dãy có đúng 2 phần tử (len(S) == 2)',
      'Khi dãy con đã được sắp xếp tăng dần',
      'Khi dãy có không quá 1 phần tử (len(S) <= 1)',
      'Khi độ sâu đệ quy đã đạt đủ log₂ n tầng chia đôi',
    ],
    answer: 2,
    explanation: 'Dãy rỗng hoặc chỉ có 1 phần tử thì đã được sắp xếp, đó là trường hợp cơ sở của đệ quy.',
  },
  {
    id: 'T8-05', chapter: 'L8', difficulty: 'medium',
    prompt: 'Trộn hai dãy đã sắp xếp có m và n phần tử thì số phép so sánh nhiều nhất là bao nhiêu?',
    options: ['m × n', 'm + n + 1', 'max(m, n)', 'm + n − 1'],
    answer: 3,
    explanation: 'Mỗi phép so sánh đưa đúng một phần tử vào kết quả; khi một dãy hết thì phần còn lại được chép thẳng. Xấu nhất chỉ còn 1 phần tử cuối không cần so sánh: m + n − 1.',
  },
  {
    id: 'T8-06', chapter: 'L8', difficulty: 'medium',
    prompt: 'Với hàm merge bên dưới, trộn A = [10, 12, 20, 27] và B = [13, 15, 22, 25]. Phần tử thứ 5 được đưa vào kết quả là?',
    code: MERGE_CODE,
    options: ['20', '15', '22', '13'],
    answer: 0,
    explanation: 'Thứ tự đưa vào: 10, 12, 13, 15, 20, 22, 25, 27. Phần tử thứ 5 là 20.',
  },
  {
    id: 'T8-07', chapter: 'L8', difficulty: 'medium',
    prompt: 'Với hàm merge bên dưới, trộn A = [10, 12, 20, 27] và B = [13, 15, 22, 25] thực hiện bao nhiêu phép so sánh A[i] <= B[j]?',
    code: MERGE_CODE,
    options: ['8', '4', '7', '6'],
    answer: 2,
    explanation: 'Sau 7 phép so sánh, B hết phần tử (đã đưa 25), còn 27 của A được chép thẳng — đúng bằng m + n − 1 = 7.',
  },
  {
    id: 'T8-08', chapter: 'L8', difficulty: 'hard',
    prompt: 'Với hàm merge bên dưới, trộn A = [1, 2, 3, 4] và B = [5, 6, 7, 8] cần bao nhiêu phép so sánh?',
    code: MERGE_CODE,
    options: ['7', '4', '8', '1'],
    answer: 1,
    explanation: 'Mọi phần tử của A đều nhỏ hơn B[0] = 5: 4 phép so sánh đưa hết A vào, rồi B được chép thẳng. Đây là trường hợp tốt nhất: min(m, n) phép so sánh.',
  },
  {
    id: 'T8-09', chapter: 'L8', difficulty: 'medium',
    prompt: 'Trong hàm merge, vì sao dùng điều kiện A[i] <= B[j] (thay vì <)?',
    code: MERGE_CODE,
    options: [
      'Để vòng lặp kết thúc sớm hơn khi gặp hai phần tử bằng nhau',
      'Để hai phần tử bằng nhau giữ nguyên thứ tự ban đầu (ổn định)',
      'Để tránh truy cập ra ngoài mảng khi một dãy đã hết phần tử',
      'Vì dùng < thì kết quả trộn sẽ sai thứ tự tăng dần',
    ],
    answer: 1,
    explanation: 'Khi bằng nhau, lấy phần tử của nửa trái trước nên thứ tự tương đối của các khóa bằng nhau được giữ — merge sort là thuật toán ổn định. Dùng < vẫn sắp đúng nhưng mất tính ổn định.',
  },
  {
    id: 'T8-10', chapter: 'L8', difficulty: 'medium',
    prompt: 'Phiên bản mergesort2(S, low, high) dùng chỉ số low/high thay vì cắt lát S[:mid], S[mid:] nhằm mục đích gì?',
    options: [
      'Giảm độ phức tạp xuống O(n)',
      'Biến merge sort thành thuật toán tại chỗ hoàn toàn, không cần mảng phụ',
      'Không tạo các danh sách con mới ở mỗi lần gọi đệ quy, đỡ tốn bộ nhớ',
      'Để có thể chọn chốt ngẫu nhiên',
    ],
    answer: 2,
    explanation: 'Cắt lát tạo bản sao ở mỗi tầng đệ quy. Làm việc trên đoạn [low, high] của cùng một danh sách chỉ cần mảng tạm khi trộn; độ phức tạp vẫn O(n log n).',
  },
  {
    id: 'T8-11', chapter: 'L8', difficulty: 'hard',
    prompt: 'Trong merge2(S, low, mid, high), vòng lặp trộn dừng khi i > mid (nửa trái đã hết). Bước tiếp theo đúng là?',
    options: [
      'Chép nốt S[i..mid] vào mảng tạm',
      'Kết thúc luôn, không cần chép gì thêm',
      'Đổi chỗ S[low] và S[high] rồi dừng',
      'Chép nốt S[j..high] vào mảng tạm',
    ],
    answer: 3,
    explanation: 'i > mid nghĩa là nửa trái đã đưa hết, nên các phần tử còn lại của nửa phải S[j..high] (đã sắp) được chép nối vào cuối.',
  },
  {
    id: 'T8-12', chapter: 'L8', difficulty: 'medium',
    prompt: 'Sắp xếp n = 8 phần tử bằng merge sort: dãy được chia đôi qua bao nhiêu tầng thì mọi dãy con chỉ còn 1 phần tử?',
    options: ['3', '8', '4', '2'],
    answer: 0,
    explanation: '8 → 4 → 2 → 1: cần log₂ 8 = 3 tầng chia.',
  },
  {
    id: 'T8-13', chapter: 'L8', difficulty: 'hard',
    prompt: 'Hệ thức truy hồi mô tả thời gian chạy của merge sort là?',
    options: ['T(n) = 2T(n/2) + Θ(n)', 'T(n) = T(n − 1) + Θ(n)', 'T(n) = 2T(n − 1) + 1', 'T(n) = T(n/2) + Θ(1)'],
    answer: 0,
    explanation: 'Hai lời gọi đệ quy trên nửa dãy cộng chi phí trộn tuyến tính; giải ra T(n) = Θ(n log n).',
  },
  {
    id: 'T8-14', chapter: 'L8', difficulty: 'easy',
    prompt: 'Trong hàm partition của bài giảng, phần tử chốt (pivot) được chọn là?',
    code: PARTITION_CODE,
    options: [
      'Phần tử cuối cùng của đoạn, S[high]',
      'Phần tử ở giữa đoạn',
      'Phần tử đầu tiên của đoạn, S[low]',
      'Phần tử nhỏ nhất của đoạn',
    ],
    answer: 2,
    explanation: 'pivotitem = S[low]: chốt là phần tử đầu đoạn đang xét.',
  },
  {
    id: 'T8-15', chapter: 'L8', difficulty: 'easy',
    prompt: 'Độ phức tạp thời gian của quick sort trong trường hợp xấu nhất là?',
    options: ['O(n log n)', 'O(n²)', 'O(n)', 'O(2ⁿ)'],
    answer: 1,
    explanation: 'Khi chốt luôn là phần tử nhỏ nhất (hoặc lớn nhất), mỗi lần phân hoạch chỉ bớt 1 phần tử: n + (n−1) + … + 1 = O(n²).',
  },
  {
    id: 'T8-16', chapter: 'L8', difficulty: 'medium',
    prompt: 'Độ phức tạp thời gian trung bình của quick sort là?',
    options: ['O(n²)', 'O(n)', 'O(n² log n)', 'O(n log n)'],
    answer: 3,
    explanation: 'Với dữ liệu ngẫu nhiên, chốt chia dãy tương đối cân bằng nên trung bình là O(n log n) — thực tế quick sort thường nhanh nhất trong các thuật toán so sánh.',
  },
  {
    id: 'T8-17', chapter: 'L8', difficulty: 'medium',
    prompt: 'Với cách chọn chốt là phần tử đầu tiên, quick sort rơi vào trường hợp xấu nhất khi dữ liệu vào là?',
    options: [
      'Dãy ngẫu nhiên, các phần tử khác nhau',
      'Dãy có số phần tử là lũy thừa của 2',
      'Dãy đã sắp xếp (tăng hoặc giảm dần)',
      'Dãy có độ dài là một số lẻ bất kỳ',
    ],
    answer: 2,
    explanation: 'Dãy đã sắp thì chốt S[low] luôn là phần tử nhỏ nhất (hoặc lớn nhất), một phía phân hoạch rỗng, phía kia còn n − 1 phần tử.',
  },
  {
    id: 'T8-18', chapter: 'L8', difficulty: 'medium',
    prompt: 'Cách nào giúp quick sort tránh rơi vào trường hợp xấu nhất với dãy đã sắp xếp?',
    options: [
      'Chọn chốt ngẫu nhiên (hoặc trung vị của ba)',
      'Luôn chọn phần tử đầu tiên của đoạn làm chốt',
      'Chép dãy ra một mảng phụ kích thước n trước khi sắp',
      'Gọi đệ quy cho nửa lớn hơn trước nửa nhỏ hơn',
    ],
    answer: 0,
    explanation: 'Chốt ngẫu nhiên làm cho không có dữ liệu vào cụ thể nào luôn gây phân hoạch lệch; kỳ vọng thời gian là O(n log n).',
  },
  {
    id: 'T8-19', chapter: 'L8', difficulty: 'medium',
    prompt: 'Ưu điểm của quick sort so với merge sort về bộ nhớ là gì?',
    options: [
      'Không cần dùng đệ quy hay ngăn xếp nào',
      'Sắp xếp tại chỗ, không cần mảng phụ cỡ n',
      'Luôn đạt O(n log n) kể cả trường hợp xấu nhất',
      'Là thuật toán sắp xếp ổn định',
    ],
    answer: 1,
    explanation: 'partition chỉ hoán đổi các phần tử trong chính mảng; bộ nhớ phụ chỉ là ngăn xếp đệ quy. Quick sort không ổn định và xấu nhất vẫn O(n²).',
  },
  {
    id: 'T8-20', chapter: 'L8', difficulty: 'hard',
    prompt: 'Chạy partition(S, 0, 6) với S = [15, 10, 12, 20, 25, 13, 22]. Sau khi hàm kết thúc, S và giá trị trả về là?',
    code: PARTITION_CODE,
    options: [
      'S = [10, 12, 13, 15, 20, 22, 25], trả về 3',
      'S = [13, 10, 12, 15, 20, 25, 22], trả về 3',
      'S = [12, 10, 13, 15, 25, 20, 22], trả về 2',
      'S = [13, 10, 12, 15, 25, 20, 22], trả về 3',
    ],
    answer: 3,
    explanation: 'Chốt 15. Các phần tử nhỏ hơn 15 (10, 12, 13) lần lượt được đổi lên đầu: [15, 10, 12, 13, 25, 20, 22], j = 3. Cuối cùng đổi S[0] với S[3]: [13, 10, 12, 15, 25, 20, 22], pivotpoint = 3.',
  },
  {
    id: 'T8-21', chapter: 'L8', difficulty: 'hard',
    prompt: 'Chạy partition(S, 0, 9) với S = [21, 15, 3, 9, 21, 6, 27, 4, 10, 16]. Hàm trả về pivotpoint bằng bao nhiêu?',
    code: PARTITION_CODE,
    options: ['7', '6', '8', '5'],
    answer: 0,
    explanation: 'Chốt 21; có 7 phần tử nhỏ hơn hẳn 21 (15, 3, 9, 6, 4, 10, 16), còn 21 thứ hai không < 21 nên ở lại phía phải. Kết quả S = [16, 15, 3, 9, 6, 4, 10, 21, 27, 21], pivotpoint = 7.',
  },
  {
    id: 'T8-22', chapter: 'L8', difficulty: 'medium',
    prompt: 'Sau khi partition trả về pivotpoint trên đoạn [low, high], quick sort gọi đệ quy thế nào?',
    options: [
      'quicksort(S, low, pivotpoint) và quicksort(S, pivotpoint, high)',
      'quicksort(S, low, pivotpoint) và quicksort(S, pivotpoint + 1, high)',
      'Chỉ gọi quicksort(S, low, pivotpoint − 1) vì nửa phải đã nằm đúng chỗ',
      'quicksort(S, low, pivotpoint − 1) và quicksort(S, pivotpoint + 1, high)',
    ],
    answer: 3,
    explanation: 'Chốt đã nằm đúng vị trí cuối cùng nên bị loại khỏi cả hai lời gọi đệ quy.',
  },
  {
    id: 'T8-23', chapter: 'L8', difficulty: 'hard',
    prompt: 'Hệ thức truy hồi cho trường hợp xấu nhất của quick sort là?',
    options: ['T(n) = 2T(n/2) + Θ(n)', 'T(n) = T(n/2) + Θ(n)', 'T(n) = T(n − 1) + Θ(n)', 'T(n) = 2T(n − 1) + Θ(1)'],
    answer: 2,
    explanation: 'Phân hoạch tốn Θ(n) và một phía rỗng, phía kia còn n − 1 phần tử; giải ra Θ(n²).',
  },
  {
    id: 'T8-24', chapter: 'L8', difficulty: 'medium',
    prompt: 'Trong hai thuật toán merge sort và quick sort (cài đặt như bài giảng), thuật toán nào là sắp xếp ổn định?',
    options: ['Chỉ quick sort', 'Chỉ merge sort', 'Cả hai', 'Không thuật toán nào'],
    answer: 1,
    explanation: 'merge giữ thứ tự khóa bằng nhau nhờ <=. partition hoán đổi các phần tử ở xa nhau nên có thể đảo thứ tự khóa bằng nhau: với S = [2, 3a, 3b, 1], phần tử 1 được đổi chỗ với 3a, sau phân hoạch S = [1, 2, 3b, 3a] — hai số 3 đã đổi thứ tự.',
  },
];

// L9: Tìm kiếm tuần tự (Bài 24), tìm kiếm nhị phân (Bài 25), bảng băm (Bài 26)
const L9: TheoryQuestion[] = [
  {
    id: 'T9-01', chapter: 'L9', difficulty: 'easy',
    prompt: 'Tìm kiếm tuần tự trên danh sách n phần tử, trường hợp xấu nhất cần bao nhiêu phép so sánh?',
    options: ['n/2', 'n', 'log₂ n', '1'],
    answer: 1,
    explanation: 'Phần tử cần tìm nằm cuối danh sách hoặc không có trong danh sách: phải so sánh với cả n phần tử.',
  },
  {
    id: 'T9-02', chapter: 'L9', difficulty: 'easy',
    prompt: 'Trường hợp tốt nhất của tìm kiếm tuần tự có độ phức tạp là?',
    options: ['O(log n)', 'O(n)', 'O(n²)', 'O(1)'],
    answer: 3,
    explanation: 'Phần tử cần tìm nằm ngay vị trí đầu tiên: chỉ cần 1 phép so sánh.',
  },
  {
    id: 'T9-03', chapter: 'L9', difficulty: 'medium',
    prompt: 'Giả sử phần tử cần tìm chắc chắn có trong danh sách N phần tử và nằm ở mỗi vị trí với xác suất như nhau. Số phép so sánh trung bình của tìm kiếm tuần tự là?',
    options: ['(N + 1) / 2', 'N(N + 1) / 2', 'N − 1', 'log₂ N'],
    answer: 0,
    explanation: 'Trung bình (1 + 2 + … + N) / N = (N + 1) / 2, vẫn là O(N).',
  },
  {
    id: 'T9-04', chapter: 'L9', difficulty: 'medium',
    prompt: 'Đoạn code bên dưới in ra gì?',
    code: SEQ_SEARCH_CODE,
    options: ['13', '12', '-1', 'None'],
    answer: 2,
    explanation: '77 không có trong danh sách: vòng lặp duyệt hết 13 phần tử rồi hàm trả về -1.',
  },
  {
    id: 'T9-05', chapter: 'L9', difficulty: 'easy',
    prompt: 'Điều kiện bắt buộc để áp dụng tìm kiếm nhị phân là?',
    options: [
      'Danh sách không có phần tử trùng',
      'Danh sách đã được sắp xếp',
      'Số phần tử là số chẵn',
      'Danh sách được cài bằng danh sách liên kết',
    ],
    answer: 1,
    explanation: 'Chỉ khi dãy đã sắp, so sánh x với phần tử giữa mới cho biết nên bỏ nửa trái hay nửa phải.',
  },
  {
    id: 'T9-06', chapter: 'L9', difficulty: 'easy',
    prompt: 'Độ phức tạp thời gian của tìm kiếm nhị phân là?',
    options: ['O(log n)', 'O(n)', 'O(1)', 'O(n log n)'],
    answer: 0,
    explanation: 'Mỗi bước loại một nửa số phần tử còn lại nên sau khoảng log₂ n bước là xong.',
  },
  {
    id: 'T9-07', chapter: 'L9', difficulty: 'medium',
    prompt: 'Trong bin_search, khi nums[mid] > x thì cập nhật thế nào?',
    code: BIN_SEARCH_CODE,
    options: ['low = mid + 1', 'high = mid', 'high = mid − 1', 'low = mid'],
    answer: 2,
    explanation: 'nums[mid] lớn hơn x nên x (nếu có) nằm bên trái mid; bỏ cả mid vì đã so sánh xong.',
  },
  {
    id: 'T9-08', chapter: 'L9', difficulty: 'hard',
    prompt: 'Gọi bin_search(nums, 18) với code bên dưới. Dãy giá trị của mid qua các vòng lặp là?',
    code: BIN_SEARCH_CODE,
    options: ['6, 3, 4', '6, 2, 3, 4', '6, 4', '6, 2, 4'],
    answer: 3,
    explanation: 'low=0, high=12 → mid=6 (25 > 18) → high=5 → mid=2 (13 < 18) → low=3 → mid=4 (18 = 18), trả về 4.',
  },
  {
    id: 'T9-09', chapter: 'L9', difficulty: 'hard',
    prompt: 'Gọi bin_search(nums, 37) với code bên dưới. Dãy giá trị của mid qua các vòng lặp là?',
    code: BIN_SEARCH_CODE,
    options: ['6, 9, 11, 10', '6, 9, 10', '6, 9, 11, 12', '6, 10, 11'],
    answer: 0,
    explanation: 'mid=6 (25 < 37) → low=7, mid=9 (35 < 37) → low=10, mid=11 (45 > 37) → high=10, mid=10 (40 > 37) → high=9 < low, trả về -1.',
  },
  {
    id: 'T9-10', chapter: 'L9', difficulty: 'medium',
    prompt: 'Tìm kiếm nhị phân trên danh sách đã sắp xếp có 1000 phần tử cần nhiều nhất bao nhiêu vòng lặp?',
    options: ['1000', '10', '500', '100'],
    answer: 1,
    explanation: 'Số vòng nhiều nhất là ⌊log₂ n⌋ + 1 = ⌊9,97⌋ + 1 = 10 (2¹⁰ = 1024 ≥ 1000).',
  },
  {
    id: 'T9-11', chapter: 'L9', difficulty: 'medium',
    prompt: 'Vì sao tìm kiếm nhị phân không hiệu quả trên danh sách liên kết đơn?',
    options: [
      'Danh sách liên kết không thể sắp xếp tăng dần được',
      'Mỗi nút chỉ lưu số nguyên nên không so sánh được',
      'Không lấy được phần tử giữa trong O(1)',
      'Tìm kiếm nhị phân chỉ chạy khi có đúng 2ⁿ phần tử',
    ],
    answer: 2,
    explanation: 'Mỗi lần lấy phần tử giữa trên danh sách liên kết tốn O(n) bước duyệt, làm mất lợi thế O(log n).',
  },
  {
    id: 'T9-12', chapter: 'L9', difficulty: 'medium',
    prompt: 'Hàm find_largest tìm phần tử lớn nhất trong danh sách n phần tử (chưa sắp xếp) bằng cách duyệt một lượt. Số phép so sánh là?',
    options: ['n', 'n / 2', 'log₂ n', 'n − 1'],
    answer: 3,
    explanation: 'Lấy phần tử đầu làm giá trị lớn nhất tạm thời rồi so sánh với n − 1 phần tử còn lại.',
  },
  {
    id: 'T9-13', chapter: 'L9', difficulty: 'medium',
    prompt: 'Bài toán thả trứng: tòa nhà có n tầng và chỉ có 1 quả trứng. Chiến lược duy nhất chắc chắn tìm được tầng cao nhất không vỡ là?',
    options: [
      'Thả ở tầng giữa rồi chia đôi — O(log n) lần thử',
      'Thả lần lượt từ tầng 1 lên trên — O(n) lần thử',
      'Thả cách 10 tầng một lần — O(√n) lần thử',
      'Thả ngẫu nhiên — O(1) lần thử',
    ],
    answer: 1,
    explanation: 'Chỉ có 1 quả trứng: vỡ là hết trứng nên không được bỏ qua tầng nào, phải thử tuần tự từ dưới lên.',
  },
  {
    id: 'T9-14', chapter: 'L9', difficulty: 'medium',
    prompt: 'Bài toán thả trứng với tòa nhà 100 tầng và không giới hạn số trứng. Dùng chiến lược tìm kiếm nhị phân, trường hợp xấu nhất cần bao nhiêu lần thử?',
    options: ['10', '14', '50', '7'],
    answer: 3,
    explanation: 'Có 101 khả năng (tầng an toàn cao nhất từ 0 đến 100); mỗi lần thử chia đôi nên cần ⌈log₂ 101⌉ = 7 lần.',
  },
  {
    id: 'T9-15', chapter: 'L9', difficulty: 'hard',
    prompt: 'Bài toán thả trứng với 100 tầng và 2 quả trứng: số lần thử tối thiểu trong trường hợp xấu nhất là?',
    options: ['14', '7', '10', '50'],
    answer: 0,
    explanation: 'Quả thứ nhất thả ở các tầng 14, 27, 39, … (bước giảm dần 14, 13, 12, …); quả thứ hai thử tuần tự trong khoảng còn lại. Cần k nhỏ nhất với k(k+1)/2 ≥ 100, tức k = 14.',
  },
  {
    id: 'T9-16', chapter: 'L9', difficulty: 'easy',
    prompt: 'Bảng băm cho phép tìm kiếm, thêm theo khóa với thời gian trung bình là?',
    options: ['O(log n)', 'O(n)', 'O(1)', 'O(n log n)'],
    answer: 2,
    explanation: 'Hàm băm tính thẳng vị trí ô chứa khóa; khi ít đụng độ, mỗi thao tác chỉ tốn thời gian hằng số.',
  },
  {
    id: 'T9-17', chapter: 'L9', difficulty: 'easy',
    prompt: 'Vai trò của hàm băm (hash function) trong bảng băm là?',
    options: [
      'Sắp xếp các khóa theo thứ tự tăng dần trong bảng',
      'Mã hóa dữ liệu để người khác không đọc được',
      'Đếm số phần tử hiện có trong bảng',
      'Biến khóa thành chỉ số ô trong bảng',
    ],
    answer: 3,
    explanation: 'Hàm băm ánh xạ khóa sang một chỉ số trong khoảng [0, kích thước bảng − 1]; put và get đều dùng chỉ số này.',
  },
  {
    id: 'T9-18', chapter: 'L9', difficulty: 'medium',
    prompt: 'Hàm băm cộng mã ASCII các ký tự rồi lấy dư cho 8. Tổng mã ASCII của chuỗi "The Little Prince" là 1584. Chuỗi này vào ô số mấy?',
    options: ['4', '1', '0', '8'],
    answer: 2,
    explanation: '1584 = 8 × 198, nên 1584 % 8 = 0. (Không có ô 8 vì chỉ số chạy từ 0 đến 7.)',
  },
  {
    id: 'T9-19', chapter: 'L9', difficulty: 'medium',
    prompt: 'Bảng băm 8 ô với h(k) = k % 8. Thêm lần lượt các khóa 1837 và 1133. Điều gì xảy ra?',
    options: [
      '1837 vào ô 5, 1133 vào ô 3',
      'Cả hai cùng vào ô 5 — xảy ra đụng độ (collision)',
      '1837 vào ô 7, 1133 vào ô 3',
      'Cả hai cùng vào ô 1 — xảy ra đụng độ (collision)',
    ],
    answer: 1,
    explanation: '1837 = 8 × 229 + 5 và 1133 = 8 × 141 + 5: hai khóa khác nhau có cùng giá trị băm 5.',
  },
  {
    id: 'T9-20', chapter: 'L9', difficulty: 'medium',
    prompt: 'Cách xử lý đụng độ mà mỗi ô của bảng băm giữ một danh sách các phần tử có cùng giá trị băm gọi là?',
    options: [
      'Nối chuỗi (separate chaining)',
      'Dò tuyến tính (linear probing)',
      'Tìm kiếm nhị phân',
      'Băm lại toàn bộ bảng sau mỗi lần thêm',
    ],
    answer: 0,
    explanation: 'Với chaining, các khóa đụng độ được nối vào danh sách của cùng một ô; tìm kiếm duyệt danh sách ngắn đó.',
  },
  {
    id: 'T9-21', chapter: 'L9', difficulty: 'hard',
    prompt: 'Điểm yếu của hàm băm "cộng mã ASCII các ký tự" là gì?',
    options: [
      'Không tính được với chuỗi có chữ hoa hoặc dấu cách',
      'Có thể cho kết quả âm khi chuỗi chứa ký tự đặc biệt',
      'Mọi hoán vị như "abc" và "cab" đều cùng giá trị băm',
      'Chạy mất O(n²) với chuỗi dài n vì phải cộng lặp lại',
    ],
    answer: 2,
    explanation: 'Phép cộng không phụ thuộc thứ tự ký tự nên mọi hoán vị đều đụng độ; hàm băm tốt nên gán trọng số theo vị trí ký tự.',
  },
  {
    id: 'T9-22', chapter: 'L9', difficulty: 'easy',
    prompt: 'Dùng từ điển (bảng băm) tra giá trị các ký hiệu La Mã, số XLIX có giá trị bao nhiêu?',
    options: ['51', '49', '59', '41'],
    answer: 1,
    explanation: 'XL = 50 − 10 = 40, IX = 10 − 1 = 9, tổng 49.',
  },
  {
    id: 'T9-23', chapter: 'L9', difficulty: 'medium',
    prompt: 'Khi đổi số La Mã sang số nguyên bằng cách duyệt từ trái sang phải, quy tắc đúng là?',
    options: [
      'Ký hiệu nhỏ hơn ký hiệu đứng ngay sau thì trừ, ngược lại thì cộng',
      'Luôn cộng giá trị mọi ký hiệu',
      'Ký hiệu lớn hơn ký hiệu đứng ngay sau thì trừ, ngược lại thì cộng',
      'Chỉ cộng ký hiệu đầu tiên và cuối cùng',
    ],
    answer: 0,
    explanation: 'Ví dụ IV: I (1) < V (5) nên trừ 1, rồi cộng 5 → 4.',
  },
  {
    id: 'T9-24', chapter: 'L9', difficulty: 'hard',
    prompt: 'Số La Mã MCMXCIX có giá trị bao nhiêu?',
    options: ['2199', '1899', '2001', '1999'],
    answer: 3,
    explanation: 'M = 1000, CM = 900, XC = 90, IX = 9: 1000 + 900 + 90 + 9 = 1999.',
  },
  {
    id: 'T9-25', chapter: 'L9', difficulty: 'hard',
    prompt: 'Số La Mã MCDXLIV có giá trị bao nhiêu?',
    options: ['1644', '1444', '1446', '1464'],
    answer: 1,
    explanation: 'M = 1000, CD = 400, XL = 40, IV = 4: 1444.',
  },
];

// MR1: Xâu ký tự
const MR1: TheoryQuestion[] = [
  {
    id: 'TM1-01', chapter: 'MR1', difficulty: 'easy',
    prompt: 'Xâu đối xứng (palindrome) là gì?',
    options: [
      'Xâu có độ dài chẵn và hai nửa bằng nhau',
      'Xâu chỉ gồm các chữ cái thường a–z',
      'Xâu đọc xuôi, đọc ngược như nhau',
      'Xâu không có ký tự nào xuất hiện hai lần',
    ],
    answer: 2,
    explanation: 'Ví dụ "racecar", "abba". "abab" có hai nửa bằng nhau nhưng đọc ngược là "baba" nên không đối xứng.',
  },
  {
    id: 'TM1-02', chapter: 'MR1', difficulty: 'easy',
    prompt: 'Nén xâu "xxyzzzzz" bằng mã hóa loạt dài (loạt chỉ một ký tự thì chỉ ghi ký tự) được kết quả nào?',
    options: ['x2y1z5', '2x1y5z', 'xyz', 'x2yz5'],
    answer: 3,
    explanation: 'Loạt "xx" → x2, "y" → y, "zzzzz" → z5: x2yz5 (cùng quy ước với ví dụ aaabccdddd → a3bc2d4).',
  },
  {
    id: 'TM1-03', chapter: 'MR1', difficulty: 'easy',
    prompt: 'Chuẩn hóa họ tên "  nGUYEN   van  AN " (bỏ dấu cách thừa, viết hoa chữ cái đầu mỗi từ) được kết quả nào?',
    options: ['Nguyen Van An', 'NGUYEN VAN AN', 'Nguyen van an', 'Nguyen Van AN'],
    answer: 0,
    explanation: 'Bỏ dấu cách ở đầu, cuối và giữa các từ cho còn đúng một; mỗi từ viết hoa chữ đầu, viết thường phần còn lại.',
  },
  {
    id: 'TM1-04', chapter: 'MR1', difficulty: 'medium',
    prompt: 'Tìm mẫu độ dài m trong văn bản độ dài n bằng cách so khớp trực tiếp tại mọi vị trí. Trường hợp xấu nhất tốn?',
    options: ['O(n + m)', 'O(n · m)', 'O(n)', 'O(m log n)'],
    answer: 1,
    explanation: 'Có khoảng n − m + 1 vị trí, mỗi vị trí so tối đa m ký tự (ví dụ văn bản "aaaa…a", mẫu "aa…ab"): O(n · m).',
  },
  {
    id: 'TM1-05', chapter: 'MR1', difficulty: 'medium',
    prompt: 'Thuật toán KMP tìm mọi vị trí xuất hiện của mẫu độ dài m trong văn bản độ dài n tốn?',
    options: ['O(n · m)', 'O(n log m)', 'O(n + m)', 'O(m²)'],
    answer: 2,
    explanation: 'Tính hàm tiền tố của mẫu mất O(m); khi so khớp, con trỏ văn bản không bao giờ lùi nên mất O(n).',
  },
  {
    id: 'TM1-06', chapter: 'MR1', difficulty: 'medium',
    prompt: 'Mẫu "aba" xuất hiện bao nhiêu lần trong "ababababa" (tính cả các lần chồng lên nhau)?',
    options: ['3', '2', '5', '4'],
    answer: 3,
    explanation: 'Các vị trí bắt đầu: 0, 2, 4, 6, tổng 4 lần. Nếu không cho chồng nhau thì chỉ có 2 lần.',
  },
  {
    id: 'TM1-07', chapter: 'MR1', difficulty: 'medium',
    prompt: 'Nhân hai số nguyên lớn có n chữ số bằng cách nhân tay từng chữ số (như trên giấy) tốn?',
    options: ['O(n)', 'O(n²)', 'O(n log n)', 'O(2ⁿ)'],
    answer: 1,
    explanation: 'Mỗi chữ số của số này nhân với mọi chữ số của số kia: n · n tích nhỏ, cộng dồn có nhớ.',
  },
  {
    id: 'TM1-08', chapter: 'MR1', difficulty: 'hard',
    prompt: 'Hàm tiền tố π (prefix function, dùng trong KMP) của xâu "abacaba" là?',
    options: ['[0, 0, 1, 0, 1, 2, 3]', '[0, 0, 1, 0, 1, 2, 1]', '[0, 1, 0, 1, 0, 1, 2]', '[0, 0, 1, 1, 2, 3, 4]'],
    answer: 0,
    explanation: 'π[i] là độ dài tiền tố dài nhất (khác cả xâu) cũng là hậu tố của s[0..i]. Ví dụ π[6] = 3 vì "aba" vừa là tiền tố vừa là hậu tố của "abacaba".',
  },
  {
    id: 'TM1-09', chapter: 'MR1', difficulty: 'hard',
    prompt: 'Chu kỳ nhỏ nhất của xâu "abcabcab" (p nhỏ nhất sao cho s[i] = s[i + p] với mọi i hợp lệ) là?',
    options: ['3', '8', '5', '6'],
    answer: 0,
    explanation: 'Theo hàm tiền tố: p = n − π[n − 1] = 8 − 5 = 3 (tiền tố "abcab" cũng là hậu tố).',
  },
  {
    id: 'TM1-10', chapter: 'MR1', difficulty: 'hard',
    prompt: 'Độ dài xâu con đối xứng dài nhất của "forgeeksskeegfor" là?',
    options: ['8', '12', '10', '6'],
    answer: 2,
    explanation: 'Xâu con "geeksskeeg" (độ dài 10) đọc xuôi ngược như nhau; không có xâu con đối xứng nào dài hơn.',
  },
];

// MR2: Heap & hàng đợi ưu tiên
const MR2: TheoryQuestion[] = [
  {
    id: 'TM2-01', chapter: 'MR2', difficulty: 'easy',
    prompt: 'Trong một min-heap, phần tử ở gốc là?',
    options: ['Phần tử nhỏ nhất', 'Phần tử lớn nhất', 'Phần tử được thêm gần nhất', 'Trung vị của các phần tử'],
    answer: 0,
    explanation: 'Mọi nút đều không lớn hơn các con, nên gốc là nhỏ nhất. Lấy nó ra mất O(log n).',
  },
  {
    id: 'TM2-02', chapter: 'MR2', difficulty: 'easy',
    prompt: 'Heap cài bằng mảng, gốc ở chỉ số 0: nút cha của nút i nằm ở chỉ số nào?',
    options: ['(i + 1) / 2', 'i / 2 + 1', '(i − 1) / 2', '2i + 1'],
    answer: 2,
    explanation: 'Chia nguyên (i − 1) / 2. Hai con của i ở 2i + 1 và 2i + 2.',
  },
  {
    id: 'TM2-03', chapter: 'MR2', difficulty: 'easy',
    prompt: 'Thêm một phần tử vào heap đang có n phần tử tốn?',
    options: ['O(1)', 'O(n)', 'O(n log n)', 'O(log n)'],
    answer: 3,
    explanation: 'Đặt phần tử vào cuối mảng rồi vun lên: đi tối đa từ lá lên gốc, tức chiều cao cây ≈ log₂ n.',
  },
  {
    id: 'TM2-04', chapter: 'MR2', difficulty: 'medium',
    prompt: 'Mảng nào dưới đây là một max-heap (gốc ở chỉ số 0)?',
    options: ['[9, 8, 7, 9, 5, 6]', '[9, 7, 8, 3, 5, 6]', '[7, 9, 8, 3, 5, 6]', '[9, 5, 8, 7, 3, 6]'],
    answer: 1,
    explanation: 'Cần a[(i − 1) / 2] ≥ a[i] với mọi i. [9, 8, 7, 9, …]: 9 ở chỉ số 3 lớn hơn cha 8. [7, 9, …]: 9 lớn hơn gốc 7. [9, 5, 8, 7, …]: 7 lớn hơn cha 5.',
  },
  {
    id: 'TM2-05', chapter: 'MR2', difficulty: 'medium',
    prompt: 'Thêm 2 vào min-heap [1, 3, 6, 5, 9, 8]. Mảng sau khi vun lên là?',
    options: ['[1, 2, 3, 5, 9, 8, 6]', '[1, 3, 6, 5, 9, 8, 2]', '[1, 3, 2, 5, 9, 8, 6]', '[2, 1, 3, 5, 9, 8, 6]'],
    answer: 2,
    explanation: '2 vào chỉ số 6, cha là chỉ số 2 (giá trị 6): đổi chỗ. Cha mới là chỉ số 0 (giá trị 1) nhỏ hơn 2 nên dừng.',
  },
  {
    id: 'TM2-06', chapter: 'MR2', difficulty: 'medium',
    prompt: 'Lấy phần tử nhỏ nhất ra khỏi min-heap [1, 3, 2, 5, 9, 8, 6]. Mảng sau khi vun xuống là?',
    options: ['[2, 3, 6, 5, 9, 8]', '[3, 2, 6, 5, 9, 8]', '[2, 3, 5, 6, 8, 9]', '[6, 3, 2, 5, 9, 8]'],
    answer: 0,
    explanation: 'Đưa phần tử cuối (6) lên gốc: [6, 3, 2, 5, 9, 8]. Con nhỏ hơn là 2 nên đổi: [2, 3, 6, 5, 9, 8]. Con của 6 (chỉ số 5) là 8 lớn hơn nên dừng.',
  },
  {
    id: 'TM2-07', chapter: 'MR2', difficulty: 'medium',
    prompt: 'Heap sort có độ phức tạp thời gian trong trường hợp xấu nhất là?',
    options: ['O(n²)', 'O(n log n)', 'O(n)', 'O(n² log n)'],
    answer: 1,
    explanation: 'Dựng heap O(n), rồi n lần lấy gốc ra, mỗi lần vun xuống O(log n). Khác quick sort, heap sort không có trường hợp O(n²).',
  },
  {
    id: 'TM2-08', chapter: 'MR2', difficulty: 'hard',
    prompt: 'Dựng heap từ mảng n phần tử bằng cách vun xuống lần lượt từ nút n/2 − 1 về nút 0 tốn?',
    options: ['O(n log n)', 'O(log n)', 'O(n²)', 'O(n)'],
    answer: 3,
    explanation: 'Phần lớn nút ở gần đáy nên vun xuống rất ngắn: tổng chi phí Σ (số nút ở độ cao h) · h ≤ 2n. Thêm từng phần tử một mới tốn O(n log n).',
  },
  {
    id: 'TM2-09', chapter: 'MR2', difficulty: 'hard',
    prompt: 'Duy trì trung vị bằng hai heap (max-heap giữ nửa nhỏ, min-heap giữ nửa lớn; số chẵn phần tử thì lấy phần tử nhỏ hơn ở giữa). Sau khi thêm lần lượt 5, 15, 1, 3, 8, trung vị là?',
    options: ['3', '8', '4', '5'],
    answer: 3,
    explanation: 'Sắp lại: 1, 3, 5, 8, 15, phần tử giữa là 5. Trung vị sau từng lần thêm là 5, 5, 5, 3, 5.',
  },
  {
    id: 'TM2-10', chapter: 'MR2', difficulty: 'hard',
    prompt: 'Tìm k phần tử lớn nhất trong n phần tử bằng một min-heap luôn giữ tối đa k phần tử. Độ phức tạp là?',
    options: ['O(n log n)', 'O(n log k)', 'O(k log n)', 'O(n · k)'],
    answer: 1,
    explanation: 'Mỗi phần tử: nếu lớn hơn gốc heap thì thay gốc và vun xuống, mỗi lần O(log k). Duyệt n phần tử: O(n log k).',
  },
  {
    id: 'TM2-11', chapter: 'MR2', difficulty: 'hard',
    prompt: 'Các cuộc họp [0, 30), [5, 10), [15, 20), [10, 25) cần ít nhất bao nhiêu phòng?',
    options: ['3', '2', '4', '1'],
    answer: 0,
    explanation: 'Trong khoảng [15, 20) có ba cuộc họp cùng diễn ra: [0, 30), [10, 25), [15, 20). [5, 10) kết thúc đúng lúc [10, 25) bắt đầu nên dùng chung phòng được.',
  },
];

// MR3: Đồ thị
const MR3: TheoryQuestion[] = [
  {
    id: 'TM3-01', chapter: 'MR3', difficulty: 'easy',
    prompt: 'Duyệt đồ thị theo chiều rộng (BFS) dùng cấu trúc dữ liệu nào?',
    options: ['Hàng đợi (queue)', 'Ngăn xếp (stack)', 'Hàng đợi ưu tiên', 'Bảng băm'],
    answer: 0,
    explanation: 'BFS thăm các đỉnh theo thứ tự khoảng cách tăng dần: đỉnh phát hiện trước được xử lý trước, đúng tính chất FIFO. DFS dùng stack (hoặc đệ quy).',
  },
  {
    id: 'TM3-02', chapter: 'MR3', difficulty: 'easy',
    prompt: 'Biểu diễn đồ thị n đỉnh bằng ma trận kề cần bao nhiêu ô nhớ?',
    options: ['n', '2n', 'n²', 'n log n'],
    answer: 2,
    explanation: 'Ma trận n × n, ô a[u][v] cho biết có cạnh u–v hay không. Danh sách kề chỉ cần O(n + m).',
  },
  {
    id: 'TM3-03', chapter: 'MR3', difficulty: 'easy',
    prompt: 'Tổng bậc các đỉnh của một đồ thị vô hướng có m cạnh bằng?',
    options: ['m', '2m', 'm²', 'm / 2'],
    answer: 1,
    explanation: 'Mỗi cạnh góp 1 vào bậc của cả hai đầu mút nên được đếm hai lần.',
  },
  {
    id: 'TM3-04', chapter: 'MR3', difficulty: 'medium',
    prompt: 'Đồ thị vô hướng có các cạnh 1–2, 1–3, 2–4, 3–4, 4–5, 5–6. BFS từ đỉnh 1 cho khoảng cách (số cạnh) tới đỉnh 6 là?',
    options: ['3', '5', '6', '4'],
    answer: 3,
    explanation: 'Mức 0: 1; mức 1: 2, 3; mức 2: 4; mức 3: 5; mức 4: 6. Một đường ngắn nhất là 1 – 2 – 4 – 5 – 6.',
  },
  {
    id: 'TM3-05', chapter: 'MR3', difficulty: 'medium',
    prompt: 'Đồ thị vô hướng có các cạnh 1–2, 1–3, 2–4, 2–5, 3–6. DFS đệ quy từ đỉnh 1 (thăm đỉnh kề nhỏ trước) cho thứ tự thăm nào?',
    options: ['1 2 3 4 5 6', '1 3 6 2 4 5', '1 2 4 3 5 6', '1 2 4 5 3 6'],
    answer: 3,
    explanation: 'Từ 1 đi sâu sang 2, từ 2 sang 4, quay lại 2 sang 5, quay về 1 sang 3 rồi 6. "1 2 3 4 5 6" là thứ tự BFS.',
  },
  {
    id: 'TM3-06', chapter: 'MR3', difficulty: 'medium',
    prompt: 'Đồ thị nào dưới đây KHÔNG phải đồ thị hai phía?',
    options: ['Chu trình 5 đỉnh', 'Chu trình 4 đỉnh', 'Cây 6 đỉnh bất kỳ', 'Đường đi 5 đỉnh'],
    answer: 0,
    explanation: 'Đồ thị là hai phía khi và chỉ khi không có chu trình độ dài lẻ. Chu trình 5 đỉnh là chu trình lẻ; cây và đường đi không có chu trình.',
  },
  {
    id: 'TM3-07', chapter: 'MR3', difficulty: 'medium',
    prompt: 'Đồ thị có hướng có thứ tự tô-pô khi và chỉ khi?',
    options: [
      'Đồ thị liên thông mạnh',
      'Có đúng một đỉnh không có cung vào',
      'Không có chu trình (có hướng)',
      'Số cung ít hơn số đỉnh',
    ],
    answer: 2,
    explanation: 'Mỗi cung u → v đòi u đứng trước v. Có chu trình thì các đỉnh trên chu trình không thể xếp được. Đồ thị không có chu trình (DAG) luôn có thứ tự tô-pô.',
  },
  {
    id: 'TM3-08', chapter: 'MR3', difficulty: 'medium',
    prompt: 'Thuật toán Dijkstra có thể cho kết quả sai khi nào?',
    options: ['Đồ thị có chu trình', 'Đồ thị có cạnh trọng số âm', 'Đồ thị vô hướng', 'Đồ thị có hơn 1000 đỉnh'],
    answer: 1,
    explanation: 'Dijkstra chốt đỉnh có khoảng cách nhỏ nhất và không xét lại; cạnh âm có thể làm một đỉnh đã chốt có đường ngắn hơn. Khi có cạnh âm dùng Bellman-Ford.',
  },
  {
    id: 'TM3-09', chapter: 'MR3', difficulty: 'hard',
    prompt: 'Đồ thị có hướng: 1→2 (4), 1→3 (1), 3→2 (2), 2→4 (1), 3→4 (5), 4→5 (3). Khoảng cách ngắn nhất từ 1 đến 5 là?',
    options: ['8', '7', '9', '6'],
    answer: 1,
    explanation: 'Đường 1 → 3 → 2 → 4 → 5 dài 1 + 2 + 1 + 3 = 7. Đường 1 → 2 → 4 → 5 dài 8; 1 → 3 → 4 → 5 dài 9.',
  },
  {
    id: 'TM3-10', chapter: 'MR3', difficulty: 'hard',
    prompt: 'Cạnh có trọng số: A–B 1, A–C 4, B–C 2, B–D 6, C–D 3, C–E 5, D–E 7. Tổng trọng số cây khung nhỏ nhất là?',
    options: ['10', '13', '11', '12'],
    answer: 2,
    explanation: 'Kruskal lấy theo trọng số tăng dần: A–B (1), B–C (2), C–D (3), bỏ A–C (tạo chu trình), lấy C–E (5). Tổng 1 + 2 + 3 + 5 = 11.',
  },
  {
    id: 'TM3-11', chapter: 'MR3', difficulty: 'hard',
    prompt: 'Đồ thị vô hướng có các cạnh 1–2, 2–3, 3–1, 3–4, 4–5. Có bao nhiêu cầu (cạnh mà bỏ đi thì đồ thị mất liên thông)?',
    options: ['1', '3', '0', '2'],
    answer: 3,
    explanation: 'Ba cạnh của tam giác 1–2–3 nằm trên chu trình nên không phải cầu. Bỏ 3–4 hoặc 4–5 đều tách đồ thị: có 2 cầu.',
  },
  {
    id: 'TM3-12', chapter: 'MR3', difficulty: 'hard',
    prompt: 'Dijkstra dùng hàng đợi ưu tiên (priority_queue) trên đồ thị n đỉnh, m cạnh có độ phức tạp là?',
    options: ['O((n + m) log n)', 'O(n · m log n)', 'O((n + m) · n)', 'O(n + m)'],
    answer: 0,
    explanation: 'Mỗi đỉnh lấy ra khỏi heap một lần và mỗi cạnh có thể đẩy thêm một phần tử vào heap; mỗi thao tác heap O(log n).',
  },
];

/** Câu của bản 1: LEGACY_OPTION_ORDER[id][k] là chỉ số hiện tại của lựa chọn có chỉ số k ở bản 1. */
export const LEGACY_OPTION_ORDER: Record<string, number[]> = {
  'T8-01': [0, 1, 2, 3],
  'T8-02': [3, 0, 1, 2],
  'T8-03': [1, 0, 2, 3],
  'T8-04': [2, 0, 1, 3],
  'T8-05': [3, 0, 1, 2],
  'T8-06': [0, 1, 2, 3],
  'T8-07': [2, 0, 1, 3],
  'T8-08': [1, 0, 2, 3],
  'T8-09': [1, 0, 2, 3],
  'T8-10': [2, 0, 1, 3],
  'T8-11': [3, 0, 1, 2],
  'T8-12': [0, 1, 2, 3],
  'T8-13': [0, 1, 2, 3],
  'T8-14': [2, 0, 1, 3],
  'T8-15': [1, 0, 2, 3],
  'T8-16': [3, 0, 1, 2],
  'T8-17': [2, 0, 1, 3],
  'T8-18': [0, 1, 2, 3],
  'T8-19': [1, 0, 2, 3],
  'T8-20': [3, 0, 1, 2],
  'T8-21': [0, 1, 2, 3],
  'T8-22': [3, 0, 1, 2],
  'T8-23': [2, 0, 1, 3],
  'T8-24': [1, 0, 2, 3],
  'T9-01': [1, 0, 2, 3],
  'T9-02': [3, 0, 1, 2],
  'T9-03': [0, 1, 2, 3],
  'T9-04': [2, 0, 1, 3],
  'T9-05': [1, 0, 2, 3],
  'T9-06': [0, 1, 2, 3],
  'T9-07': [2, 0, 1, 3],
  'T9-08': [3, 0, 1, 2],
  'T9-09': [0, 1, 2, 3],
  'T9-10': [1, 0, 2, 3],
  'T9-11': [2, 0, 1, 3],
  'T9-12': [3, 0, 1, 2],
  'T9-13': [1, 0, 2, 3],
  'T9-14': [3, 0, 1, 2],
  'T9-15': [0, 1, 2, 3],
  'T9-16': [2, 0, 1, 3],
  'T9-17': [3, 0, 1, 2],
  'T9-18': [2, 0, 1, 3],
  'T9-19': [1, 0, 2, 3],
  'T9-20': [0, 1, 2, 3],
  'T9-21': [2, 0, 1, 3],
  'T9-22': [1, 0, 2, 3],
  'T9-23': [0, 1, 2, 3],
  'T9-24': [3, 0, 1, 2],
  'T9-25': [1, 0, 2, 3],
};

export const THEORY_BANK: TheoryQuestion[] = [...L1, ...L2, ...L31, ...L32, ...L4, ...L5, ...L6, ...L7, ...L8, ...L9, ...MR1, ...MR2, ...MR3];

export const THEORY_MAP = new Map(THEORY_BANK.map(q => [q.id, q]));
