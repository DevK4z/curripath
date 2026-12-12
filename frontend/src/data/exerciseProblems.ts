// Full, self-contained problem texts: solvable without the lecture slides.
// Example input/output come from EXERCISE_SOLUTIONS, so they always match the reference code.
// Kept apart from exercises.ts, which records what the slides themselves say.
export interface ExerciseProblem {
  problem: string;
  input?: string;
  output?: string;
  note?: string;
  // The example output is the answer itself (trace/analysis tasks): keep it behind a toggle.
  hideAnswer?: boolean;
}

const N_ARRAY = 'Dòng 1: số nguyên n.\nDòng 2: n số nguyên của dãy.';
const PASSES = 'Dãy sau mỗi lượt của vòng lặp ngoài, mỗi lượt một dòng (n−1 dòng); sau đó in thêm một dòng là dãy kết quả cuối cùng.';
const NO_INPUT = 'Không có. Dữ liệu viết sẵn trong chương trình.';
const PARTITIONS = 'Toàn bộ dãy sau mỗi lần phân hoạch, mỗi lần một dòng; sau đó in thêm một dòng là dãy kết quả cuối cùng.';
const HOARE = 'Phân hoạch một đoạn [l, r]:\n1. pivot = a[(l+r)/2], i = l, j = r.\n2. Tăng i khi a[i] < pivot; giảm j khi a[j] > pivot.\n3. Nếu i ≤ j: đổi chỗ a[i], a[j] rồi i++, j--.\n4. Lặp lại bước 2–3 đến khi i > j.\nSau đó sắp xếp đệ quy [l, j] trước, rồi [i, r].';
const ROTATED = 'Cây in xoay ngang: nhánh phải ở trên, nhánh trái ở dưới, mỗi mức lùi vào 2 dấu cách.';
const MERGES = 'Toàn bộ dãy sau mỗi lần trộn, mỗi lần một dòng; sau đó in thêm một dòng là dãy kết quả cuối cùng.';
const MEETINGS = 'Dòng 1: n.\nDòng 2: n thời điểm bắt đầu.\nDòng 3: n thời điểm kết thúc.';

export const EXERCISE_PROBLEMS: Record<string, ExerciseProblem> = {
  // ---------- L1 ----------
  'L1-01': {
    problem: 'Cho đoạn mã Bubble Sort sắp xếp mảng A gồm n phần tử tăng dần:\n\nfor (int i = n - 1; i >= 0; i--)\n    for (int j = 1; j <= i; j++)\n        if (A[j - 1] > A[j])\n            swap(A[j - 1], A[j]);\n\na) Vòng lặp trong chạy bao nhiêu lần ứng với mỗi i? Tổng số phép so sánh theo n là bao nhiêu?\nb) Cho biết độ phức tạp theo Big-O trong trường hợp tốt nhất và xấu nhất.\nc) Viết chương trình sắp xếp dãy và đếm số phép so sánh để kiểm chứng.',
    input: N_ARRAY, output: 'Dòng 1: dãy đã sắp xếp.\nDòng 2: comparisons=số phép so sánh.', hideAnswer: true,
  },
  'L1-02': {
    problem: 'Cho hai ma trận vuông A và B kích thước n×n. Tính ma trận tích R = A×B bằng ba vòng lặp lồng nhau, trong đó R[i][j] là tổng của A[i][k]·B[k][j] với k = 0..n−1.\n\nSau khi viết chương trình, hãy trả lời: có bao nhiêu phép nhân được thực hiện theo n, và độ phức tạp Big-O là gì?',
    input: 'Dòng 1: n.\nn dòng tiếp theo: ma trận A.\nn dòng tiếp theo: ma trận B.', output: 'n dòng, mỗi dòng n số của ma trận R.',
  },
  // ---------- L2 ----------
  'L2-01': {
    problem: 'Cho hai số nguyên dương a và b. Viết hàm đệ quy tìm ước chung lớn nhất (UCLN) bằng phép trừ:\n• Nếu a = b thì UCLN là a.\n• Nếu a > b thì UCLN(a, b) = UCLN(a − b, b).\n• Nếu a < b thì UCLN(a, b) = UCLN(a, b − a).',
    input: 'Hai số nguyên dương a và b.', output: 'UCLN của a và b.',
  },
  'L2-02': {
    problem: 'Cho số nguyên n (0 ≤ n ≤ 20). Viết hàm đệ quy tính n!, biết:\n• 0! = 1\n• n! = n · (n−1)! với n ≥ 1',
    input: 'Số nguyên n.', output: 'Giá trị n!.', note: 'Với n lớn, int bị tràn: hãy dùng long long.',
  },
  'L2-03': {
    problem: 'Bài toán thỏ: ban đầu có một cặp thỏ con và thỏ không bao giờ chết. Một cặp thỏ từ khi ra đời được hai tháng thì bắt đầu sinh, mỗi tháng sinh thêm một cặp. Số cặp thỏ theo tháng tạo thành dãy Fibonacci:\n• F(0) = F(1) = 1\n• F(n) = F(n−1) + F(n−2) với n > 1\n\nCho n (0 ≤ n ≤ 30), viết hàm đệ quy tính F(n). Vẽ cây lời gọi của F(5) và chỉ ra những bài toán con bị tính lặp lại.',
    input: 'Số nguyên n.', output: 'F(n).', note: 'Nên chạy trực quan với n ≤ 6 để cây lời gọi không quá lớn.',
  },
  'L2-04': {
    problem: 'Có ba cọc A, B, C. Ban đầu n đĩa kích thước khác nhau nằm trên cọc A, đĩa lớn ở dưới, đĩa nhỏ ở trên. Hãy chuyển cả n đĩa sang cọc C, dùng B làm cọc trung gian, theo hai quy tắc:\n• Mỗi lần chỉ chuyển một đĩa trên cùng của một cọc.\n• Không được đặt đĩa lớn lên trên đĩa nhỏ.\n\nIn ra các bước chuyển với số bước ít nhất.',
    input: 'Số nguyên n (1 ≤ n ≤ 15).', output: 'Mỗi dòng một bước, dạng "A -> C".',
  },
  'L2-05': {
    problem: 'Hai dãy X và Y được định nghĩa thông qua lẫn nhau:\n• X(0) = 1, Y(0) = 1\n• X(n) = X(n−1) + Y(n−1)\n• Y(n) = 2 · X(n−1) · Y(n−1)\n\nCho n (0 ≤ n ≤ 5), viết hai hàm đệ quy gọi lẫn nhau để tính X(n) và Y(n).',
    input: 'Số nguyên n.', output: 'X(n) và Y(n) trên một dòng, cách nhau một dấu cách.',
  },
  'L2-06': {
    problem: 'Cho số nguyên dương n (n ≤ 20). Liệt kê tất cả dãy nhị phân độ dài n theo thứ tự tăng dần (từ toàn số 0 đến toàn số 1).',
    input: 'Số nguyên n.', output: '2ⁿ dòng, mỗi dòng một dãy nhị phân.',
  },
  'L2-07': {
    problem: 'Cho số nguyên dương n (n ≤ 10). Liệt kê tất cả hoán vị của các số 1, 2, …, n theo thứ tự từ điển. Dùng quay lui với một mảng đánh dấu những số đã chọn.',
    input: 'Số nguyên n.', output: 'n! dòng, mỗi dòng một hoán vị, các số viết liền nhau.',
  },
  'L2-08': {
    problem: 'Cho n và k (1 ≤ k ≤ n ≤ 20). Liệt kê tất cả tổ hợp chập k của các số 1..n. Mỗi tổ hợp viết theo thứ tự tăng x₁ < x₂ < … < xₖ, các tổ hợp liệt kê theo thứ tự từ điển.',
    input: 'Hai số n và k.', output: 'Mỗi dòng một tổ hợp, các số viết liền nhau.',
  },
  'L2-09': {
    problem: 'Xếp n quân hậu (1 ≤ n ≤ 10) lên bàn cờ n×n sao cho không có hai quân nào ăn được nhau: không cùng hàng, không cùng cột và không cùng đường chéo. Liệt kê tất cả cách xếp.\n\nMỗi hàng đặt đúng một quân. Khi thử cột j cho hàng i, đánh dấu cột j, đường chéo i+j và đường chéo i−j để biết ô có bị ăn không.',
    input: 'Số nguyên n.', output: 'Mỗi dòng một cách xếp gồm n số: số thứ i là cột của quân hậu ở hàng i (cột đánh số từ 1).',
  },
  'L2-10': {
    problem: 'Cho dãy n số nguyên a₁, …, aₙ và số nguyên dương M. Tìm tất cả tập con có tổng bằng M. Hai phần tử ở hai vị trí khác nhau được coi là khác nhau, kể cả khi cùng giá trị; các số có thể âm.',
    input: 'Dòng 1: n và M.\nDòng 2: n số nguyên.', output: 'Mỗi dòng một tập con, ghi dạng vị_trí:giá_trị (vị trí từ 1). Thứ tự các tập con tùy ý.', note: 'Đề gốc cho n < 100, nhưng cách vét cạn O(2ⁿ) chỉ chạy được khi n ≤ 25.',
  },
  'L2-11': {
    problem: 'Trên bàn cờ n×n (1 ≤ n ≤ 6), quân mã xuất phát ở ô góc trên bên trái và đi theo luật cờ vua. Tìm một hành trình đi qua tất cả các ô, mỗi ô đúng một lần (không cần quay về ô đầu).\n\nTám nước đi của mã:\ndX = {-1, -2, -2, -1, 1, 2, 2, 1}\ndY = {-2, -1, 1, 2, 2, 1, -1, -2}',
    input: 'Số nguyên n.', output: 'Bảng n×n, mỗi ô ghi thứ tự quân mã đi tới (bắt đầu từ 1). Nếu không có hành trình, in NO.', note: 'Có thể có nhiều hành trình đúng, kết quả của bạn không cần giống ví dụ.',
  },
  'L2-12': {
    problem: 'Cho dãy A gồm n số nguyên. Có thể chia các phần tử của A thành hai nhóm có tổng bằng nhau hay không? Mỗi phần tử thuộc đúng một nhóm; các phần tử trong một nhóm không cần đứng liền nhau.',
    input: N_ARRAY, output: 'YES nếu chia được, NO nếu không.',
  },
  'L2-13': {
    problem: 'Mê cung là bảng n×n (n ≤ 30): ô 0 được đi, ô 1 là tường. Chuột ở ô (1,1) góc trên trái, cần đến ô (n,n) góc dưới phải. Mỗi bước chuột sang một trong bốn ô kề cạnh (lên, xuống, trái, phải) không phải tường. Tìm một đường đi.',
    input: 'Dòng 1: n.\nn dòng tiếp theo: bảng gồm các số 0 và 1.', output: 'Mỗi dòng một ô trên đường đi, dạng hàng,cột (đánh số từ 1). Nếu không có đường, in NO.', note: 'Có thể có nhiều đường đúng.',
  },
  'L2-14': {
    problem: 'Cho số nguyên dương N (N ≤ 30). Liệt kê tất cả cách viết N thành tổng các số nguyên dương. Hai cách chỉ khác thứ tự số hạng thì tính là một (1+2 và 2+1 là một cách).',
    input: 'Số nguyên N.', output: 'Mỗi dòng một cách, các số hạng theo thứ tự không giảm.',
  },
  // ---------- L3.1 ----------
  'L3.1-01': {
    problem: 'Cho số nguyên n (0 ≤ n ≤ 400). Đếm số cách viết n thành tổng các số nguyên dương, không phân biệt thứ tự. Ví dụ n = 5 có 7 cách: 5, 4+1, 3+2, 3+1+1, 2+2+1, 2+1+1+1, 1+1+1+1+1. Quy ước n = 0 có 1 cách.\n\nGiải bằng quy hoạch động từ dưới lên (bottom-up). Gọi f(m, v) là số cách viết v bằng các số không vượt quá m:\n• f(m, v) = f(m−1, v) nếu v < m\n• f(m, v) = f(m−1, v) + f(m, v−m) nếu v ≥ m',
    input: 'Số nguyên n.', output: 'Số cách.', note: 'Với n gần 400, kết quả vượt long long: cần cộng số lớn (chuỗi hoặc mảng chữ số).',
  },
  'L3.1-02': {
    problem: 'Cho số nguyên n (0 ≤ n ≤ 400). Đếm số cách viết n thành tổng các số nguyên dương, không phân biệt thứ tự (n = 5 có 7 cách).\n\nGiải bằng đệ quy có nhớ (top-down). Gọi f(m, v) là số cách viết v bằng các số không vượt quá m, đáp án là f(n, n):\n• f(0, 0) = 1; f(0, v) = 0 với v > 0\n• f(m, v) = f(m−1, v) nếu v < m\n• f(m, v) = f(m−1, v) + f(m, v−m) nếu v ≥ m\n\nBảng nhớ phải phân biệt "chưa tính" với "đã tính và bằng 0".',
    input: 'Số nguyên n.', output: 'Số cách.', note: 'Với n gần 400, kết quả vượt long long: cần cộng số lớn.',
  },
  'L3.1-03': {
    problem: 'Dãy Fibonacci: f(1) = f(2) = 1, f(n) = f(n−1) + f(n−2) với n > 2.\n\nTính f(n) theo hai cách:\na) Lưu bảng: tính f(1), f(2), …, f(n) vào mảng.\nb) Tính luân phiên: chỉ giữ hai giá trị gần nhất.\n\nSo sánh thời gian và bộ nhớ của hai cách với đệ quy thông thường: vì sao đệ quy thường không tính nổi f(100)?',
    input: 'Số nguyên n (n ≥ 1).', output: 'Hai dòng: kết quả theo cách a và theo cách b.', note: 'f(100) vượt số nguyên 64-bit: cần cộng số lớn.',
  },
  'L3.1-04': {
    problem: 'Cho dãy n số nguyên. Tìm dãy con tăng nghiêm ngặt dài nhất (LIS): chọn một số phần tử, giữ nguyên thứ tự (không cần đứng liền nhau), sao cho phần tử sau lớn hơn phần tử trước.\n\nLập bảng quy hoạch động và truy vết để in ra dãy con.',
    input: N_ARRAY, output: 'Dòng 1: độ dài lớn nhất.\nDòng 2: một dãy con đạt độ dài đó.', note: 'Có thể có nhiều dãy con cùng độ dài.',
  },
  'L3.1-05': {
    problem: 'Có n gói hàng (n ≤ 100), gói i nặng W[i] và có giá trị V[i]. Ba lô chứa được tối đa khối lượng M. Chọn các gói bỏ vào ba lô để tổng giá trị lớn nhất mà tổng khối lượng không vượt quá M. Mỗi gói chỉ lấy nguyên gói và tối đa một lần. Truy vết các gói được chọn.',
    input: 'Dòng 1: n và M.\nDòng 2: n khối lượng W.\nDòng 3: n giá trị V.', output: 'Dòng 1: tổng giá trị lớn nhất.\nDòng 2: số thứ tự các gói được chọn (từ 1), thứ tự tùy ý.',
  },
  'L3.1-06': {
    problem: 'Cho hai xâu X và Y không chứa dấu cách. Tìm xâu con chung dài nhất (LCS): xâu Z dài nhất có thể nhận được từ cả X và Y bằng cách xóa bớt một số ký tự, giữ nguyên thứ tự các ký tự còn lại (không cần liền nhau).',
    input: 'Dòng 1: xâu X.\nDòng 2: xâu Y.', output: 'Một xâu con chung dài nhất.', note: 'Có thể có nhiều đáp án cùng độ dài.',
  },
  'L3.1-07': {
    problem: 'Trên mặt phẳng tọa độ nguyên có n phần quà (n ≤ 10⁶). Robot đi từ điểm (sx, sy) đến điểm (tx, ty) và chỉ được đi sang phải hoặc lên trên (không đi sang trái, không đi xuống). Đi qua điểm có quà thì nhặt quà. Hỏi robot nhặt được nhiều nhất bao nhiêu phần quà?\n\nHướng giải: bỏ các quà ngoài vùng đi được, sắp xếp theo x tăng dần (cùng x thì y tăng dần), rồi tìm dãy con không giảm dài nhất của các tung độ y.',
    input: 'Dòng 1: n sx sy tx ty.\nn dòng tiếp theo: tọa độ x y của từng phần quà.', output: 'Số phần quà nhiều nhất.', note: 'Nhiều quà cùng một điểm thì nhặt được hết. Với n lớn cần thuật toán O(n log n).',
  },
  'L3.1-08': {
    problem: 'Trên hai đường thẳng song song a và b, mỗi đường có n điểm (n ≤ 10⁶). Các điểm trên mỗi đường được ghi nhãn từ trái sang phải bằng một hoán vị của 1..n. Nối các cặp điểm cùng nhãn trên hai đường bằng đoạn thẳng. Hãy chọn nhiều đoạn nhất sao cho không có hai đoạn nào cắt nhau.',
    input: 'Dòng 1: n.\nDòng 2: nhãn các điểm trên đường a từ trái sang phải.\nDòng 3: nhãn các điểm trên đường b từ trái sang phải.', output: 'Số đoạn nhiều nhất.', note: 'Cách O(n²) dùng LCS quá chậm khi n lớn; hãy nghĩ cách quy về LIS O(n log n).',
  },
  'L3.1-09': {
    problem: 'Để tìm dãy con tăng dài nhất (LIS) của dãy A, có người đề xuất: sắp xếp A tăng dần thành dãy B, rồi tìm xâu con chung dài nhất LCS(A, B).\n\na) Cách này có đúng với dãy tăng nghiêm ngặt không? Tìm một phản ví dụ khi A có phần tử trùng nhau.\nb) Nếu A không có phần tử trùng thì cách này đúng không?\nc) So sánh độ phức tạp với thuật toán LIS O(n log n): vì sao không nên làm theo cách này?',
    input: 'Không có. Đây là câu hỏi lý thuyết, bạn có thể viết chương trình kiểm chứng phản ví dụ.', hideAnswer: true,
  },
  'L3.1-10': {
    problem: 'Cho hai số nguyên dương x và y, mỗi số có tối đa 1000 chữ số và không chứa chữ số 0. Tìm số z lớn nhất nhận được bằng cách xóa bớt một số chữ số của x, và cũng nhận được bằng cách xóa bớt một số chữ số của y (giữ nguyên thứ tự các chữ số còn lại).\n\nChú ý: LCS thông thường chưa đủ. Với x = 1919 và y = 9191, cả 919 và 191 đều dài 3, nhưng đáp án phải là 919.',
    input: 'Dòng 1: số x.\nDòng 2: số y.', output: 'Số z lớn nhất; in NONE nếu x và y không có chữ số chung nào.',
  },
  'L3.1-11': {
    problem: 'Cần tính tích n ma trận A₁·A₂·…·Aₙ, trong đó Aᵢ có kích thước d[i−1] × d[i]. Nhân ma trận p×q với ma trận q×r tốn p·q·r phép nhân. Vì phép nhân ma trận có tính kết hợp, cách đặt ngoặc khác nhau cho số phép nhân khác nhau. Tìm số phép nhân ít nhất.\n\nVí dụ 3 ma trận 10×30, 30×5, 5×60: (A₁A₂)A₃ tốn 10·30·5 + 10·5·60 = 4500, còn A₁(A₂A₃) tốn 27000.',
    input: 'Dòng 1: n.\nDòng 2: n+1 số d[0], d[1], …, d[n].', output: 'Số phép nhân ít nhất.', note: 'Slide chỉ nêu tên "Bài toán nhân ma trận"; đề này được bổ sung để bạn có bài luyện.',
  },
  // ---------- L3.2 ----------
  'L3.2-01': {
    problem: 'Có n cuộc họp muốn dùng chung một phòng, cuộc họp i bắt đầu lúc start[i] và kết thúc lúc finish[i]. Chọn nhiều cuộc họp nhất sao cho không có hai cuộc nào chồng giờ. Cuộc sau được bắt đầu đúng lúc cuộc trước kết thúc.\n\nCuộc họp đánh số từ 0. Đề xuất thuật toán tham lam và cài đặt.',
    input: MEETINGS, output: 'Dòng 1: số cuộc họp nhiều nhất.\nDòng 2: số thứ tự các cuộc họp được chọn.',
  },
  'L3.2-02': {
    problem: 'Bạn có vô số đồng xu 500, 100, 50 và 10 won. Viết hàm coin_change đổi số tiền cho trước bằng ít xu nhất theo cách tham lam: luôn lấy đồng xu lớn nhất còn lấy được.\n\nÁp dụng: đổi 870 won và ghi lại từng đồng xu được chọn.',
    input: 'Dòng 1: số loại xu n và số tiền.\nDòng 2: n mệnh giá, giảm dần.', output: 'Mỗi dòng "mệnh giá: số lượng"; dòng cuối "count=tổng số xu remaining=tiền còn dư".',
  },
  'L3.2-03': {
    problem: 'Viết hàm coin_change(coins, amount) nhận danh sách mệnh giá và số tiền, trả về số lượng cần dùng của từng loại tiền theo cách tham lam (số lượng mỗi loại không giới hạn).\n\nÁp dụng: coins = [500, 200, 100, 50, 20, 10, 5, 2, 1], amount = 10352.',
    input: 'Dòng 1: số loại tiền n và số tiền.\nDòng 2: n mệnh giá, giảm dần.', output: 'Mỗi dòng "mệnh giá: số lượng"; dòng cuối "count=tổng số tờ remaining=tiền còn dư".',
  },
  'L3.2-04': {
    problem: 'Viết hàm activity_selection(start, finish) chọn nhiều hoạt động nhất sao cho không có hai hoạt động nào chồng giờ (hoạt động sau được bắt đầu đúng lúc hoạt động trước kết thúc). Hoạt động đánh số từ 0.\n\nÁp dụng với 10 hoạt động:\nID     : 0  1  2  3  4  5  6  7  8  9\nstart  : 1  5  2  1  2  4  6  2  4  7\nfinish : 4  8  5  6  6  7  9  7  6 11\n\nChú ý: dữ liệu chưa sắp theo giờ kết thúc, nên khi sắp xếp phải giữ lại ID.',
    input: MEETINGS, output: 'Dòng 1: số hoạt động nhiều nhất.\nDòng 2: ID các hoạt động được chọn.', note: 'Có thể có nhiều cách chọn cùng số lượng.',
  },
  'L3.2-05': {
    problem: 'Ba lô chứa được tối đa khối lượng M = 36. Có 10 đồ vật:\nĐồ vật   :  1  2  3  4  5  6  7  8  9 10\nCân nặng : 10  5  2 16  2  9  5  8 15  6\nGiá trị  : 12  6  7  4  6 12  9  6  8 11\n\nChọn các đồ vật sao cho tổng cân nặng không vượt quá M và tổng giá trị lớn nhất. Mỗi đồ vật lấy nguyên hoặc không lấy.\n\nThử giải bằng tham lam (ưu tiên giá trị/cân nặng lớn) và đối chiếu với kết quả tối ưu.',
    input: 'Dòng 1: n và M.\nDòng 2: n cân nặng.\nDòng 3: n giá trị.', output: 'Dòng 1: tổng giá trị lớn nhất.\nDòng 2: số thứ tự các đồ vật được chọn (từ 1), thứ tự tùy ý.', note: 'Tham lam không bảo đảm tối ưu khi không được chia nhỏ đồ vật; kết quả mẫu tính bằng quy hoạch động.',
  },
  'L3.2-06': {
    problem: 'Cho các mệnh giá coins = [500, 400, 100, 50, 10], số lượng không giới hạn, và số tiền amount = 800.\n\na) Thuật toán tham lam coin_change (luôn lấy đồng lớn nhất còn lấy được) cho kết quả gì, dùng bao nhiêu xu?\nb) Đó có phải cách dùng ít xu nhất không? Nếu không, cách tốt nhất là gì?\nc) Rút ra kết luận: khi nào không được dùng tham lam để đổi tiền?',
    input: 'Dòng 1: số loại xu n và số tiền.\nDòng 2: n mệnh giá, giảm dần.', output: 'Mỗi dòng "mệnh giá: số lượng" của cách tham lam; dòng cuối "count=tổng số xu remaining=tiền còn dư".', hideAnswer: true,
  },
  'L3.2-07': {
    problem: 'Trong ví chỉ có 7 đồng xu: 500, 100, 50, 50, 50, 10, 10 won. Hãy chọn các đồng xu trong ví để trả đúng 710 won bằng ít xu nhất. Mỗi đồng chỉ dùng được một lần.',
    input: 'Dòng 1: số đồng xu n và số tiền cần trả.\nDòng 2: n đồng xu đang có.', output: 'Dòng 1: số xu ít nhất.\nDòng 2: các đồng xu được chọn, thứ tự tùy ý.\nNếu không trả đúng được, in NO.',
  },
  'L3.2-08': {
    problem: 'Viết hàm coin_change2 tìm số đồng xu ít nhất để trả đúng số tiền cho trước, biết danh sách các đồng xu đang có. Mỗi đồng chỉ dùng được một lần.\n\nÁp dụng: có các đồng 500, 50, 50, 100, 50, 10, 10; cần trả 710.',
    input: 'Dòng 1: số đồng xu n và số tiền cần trả.\nDòng 2: n đồng xu đang có (không cần sắp thứ tự).', output: 'Dòng 1: số xu ít nhất.\nDòng 2: các đồng xu được chọn, thứ tự tùy ý.\nNếu không trả đúng được, in NO.', note: 'Tham lam không phải lúc nào cũng đúng khi số xu hữu hạn.',
  },
  // ---------- L4 ----------
  'L4-01': {
    problem: 'Viết chương trình quản lý danh sách liên kết đơn chứa số nguyên, điều khiển bằng menu:\n1 x : thêm nút x vào đầu\n2 x : thêm nút x vào cuối\n3 k x₁…xₖ : thêm lần lượt k nút vào đầu\n4 k x₁…xₖ : thêm lần lượt k nút vào cuối\n5 q x : thêm nút x vào sau nút có giá trị q\n6 : in danh sách\n7 x : tìm nút x, in FOUND hoặc NOT FOUND\n8 k : in giá trị nút thứ k (từ 1), in INVALID nếu không có\n9 : in số nút\n10 x : xóa nút đầu tiên có giá trị x\n11 : xóa toàn bộ danh sách\n12 : in tổng giá trị các nút\n13 x : chèn x vào danh sách đang tăng dần sao cho vẫn tăng dần\n0 : thoát',
    input: 'Các lệnh theo menu trên, kết thúc bằng 0.', output: 'Kết quả của các lệnh 6, 7, 8, 9, 12, mỗi kết quả một dòng.',
  },
  'L4-02': {
    problem: 'Chuẩn bị cấu trúc cho danh sách liên kết đơn chứa số nguyên:\na) Khai báo struct Node gồm dữ liệu và con trỏ next.\nb) Khai báo struct List gồm hai con trỏ pHead và pTail.\nc) Viết hàm khởi tạo danh sách rỗng.\nd) Viết hàm tạo một nút mới chứa giá trị x.\ne) Trong main: tạo danh sách rỗng và in số nút; sau đó tạo nút chứa 7, đưa vào danh sách và in danh sách.\n\nLàm thêm: sửa Node để chứa thông tin sinh viên (mã số, họ tên, điểm).',
    input: NO_INPUT, output: 'Dòng 1: số nút của danh sách rỗng.\nDòng 2: danh sách sau khi thêm nút 7.',
  },
  'L4-03': {
    problem: 'Với danh sách liên kết đơn có pHead và pTail, viết ba hàm:\na) Thêm nút vào đầu danh sách.\nb) Thêm nút vào cuối danh sách.\nc) Thêm nút vào sau nút q cho trước.\n\nXử lý đúng khi danh sách rỗng, khi q = NULL và khi q là nút cuối (phải cập nhật pTail).\n\nKiểm thử trong main: dùng cả ba hàm trên, theo thứ tự bạn chọn, để tạo ra danh sách 1 2 3 4.',
    input: NO_INPUT, output: 'Danh sách sau khi chèn.',
  },
  'L4-04': {
    problem: 'Với danh sách liên kết đơn chứa số nguyên, viết hai hàm:\na) Duyệt và in tất cả phần tử.\nb) Tìm nút có khóa x: trả về con trỏ tới nút, hoặc NULL nếu không có.\n\nKiểm thử trong main: tạo danh sách 1 → 3 → 5, in danh sách, rồi tìm x = 3.',
    input: NO_INPUT, output: 'Dòng 1: danh sách.\nDòng 2: FOUND hoặc NOT FOUND.',
  },
  'L4-05': {
    problem: 'Với danh sách liên kết đơn có pHead và pTail, viết các hàm:\na) Xóa nút đầu.\nb) Xóa nút đứng sau nút q.\nc) Xóa nút đầu tiên có khóa k.\nd) Hủy toàn bộ danh sách.\ne) Đếm số nút.\nf) PickHead: tách nút đầu ra khỏi danh sách và trả về con trỏ tới nút đó (không giải phóng).\n\nKiểm thử trong main: tự tạo một danh sách 4–6 nút, gọi lần lượt từng hàm, in danh sách và số nút sau mỗi bước. Cuối cùng hủy danh sách, số nút phải bằng 0.',
    input: NO_INPUT, output: 'Danh sách và số nút sau các thao tác (tùy danh sách bạn tạo).', note: 'Phân biệt tách nút ra khỏi danh sách và giải phóng nút bằng delete. Kết quả của code mẫu dùng dữ liệu riêng, không cần giống.', hideAnswer: true,
  },
  'L4-06': {
    problem: 'Cài đặt danh sách liên kết đôi, mỗi nút có hai con trỏ pPrev và pNext. Viết hàm tạo nút và bốn hàm chèn:\na) Chèn vào đầu.\nb) Chèn vào cuối.\nc) Chèn trước nút q.\nd) Chèn sau nút q.\n\nKiểm thử trong main: chèn 2 vào đầu, chèn 4 vào cuối, chèn 1 trước nút 2, chèn 3 sau nút 2, rồi in danh sách.',
    input: NO_INPUT, output: 'Danh sách sau khi chèn.',
  },
  'L4-07': {
    problem: 'Với danh sách liên kết đôi (mỗi nút có pPrev và pNext), viết năm hàm xóa:\na) Xóa nút đầu.\nb) Xóa nút cuối.\nc) Xóa nút trước q.\nd) Xóa nút sau q.\ne) Xóa nút có khóa k.\n\nKiểm thử trong main: tạo danh sách 1 2 3 4 5 6 7; xóa đầu; xóa cuối; cho q là nút 4, xóa nút trước q rồi xóa nút sau q; cuối cùng xóa nút có khóa 4. In danh sách.',
    input: NO_INPUT, output: 'Danh sách còn lại.', note: 'Kiểm tra con trỏ NULL trước khi truy cập, nhất là khi xóa nút đầu hoặc nút cuối.',
  },
  'L4-08': {
    problem: 'Cài đặt danh sách liên kết vòng: nút cuối trỏ về nút đầu. Viết các hàm:\na) Tìm nút có khóa x (dừng khi đi hết một vòng).\nb) Chèn đầu, chèn cuối, chèn sau nút q.\nc) Xóa nút đầu, xóa nút sau q.\n\nKiểm thử trong main: chèn đầu 2, chèn đầu 1, chèn cuối 4, chèn 3 sau nút 2 rồi in danh sách. Tiếp theo xóa nút đầu, xóa nút sau nút 2 rồi in lại.',
    input: NO_INPUT, output: 'Hai dòng: danh sách sau khi chèn và sau khi xóa.', note: 'Xử lý cả danh sách rỗng và danh sách chỉ còn một nút.',
  },
  // ---------- L5 ----------
  'L5-01': {
    problem: 'Cho một ngăn xếp (stack) rỗng và chuỗi thao tác: mỗi số nghĩa là push số đó, dấu "-" nghĩa là pop.\n\nVới chuỗi 5 3 2 - - 4, hãy vẽ stack sau từng thao tác, chỉ ra đỉnh stack và các số được lấy ra. Sau đó viết chương trình mô phỏng.',
    input: 'Các thao tác trên một dòng, cách nhau bởi dấu cách.', output: 'Mỗi lần pop in "pop giá_trị". Sau mỗi thao tác in "bottom -> top: …" là nội dung stack từ đáy lên đỉnh.', hideAnswer: true,
  },
  'L5-02': {
    problem: 'Cài đặt stack bằng mảng có sức chứa N, biến top giữ vị trí đỉnh (top = −1 khi rỗng). Viết các hàm khởi tạo, isEmpty, isFull, push, pop.\n\nKiểm thử với N = 3: push lần lượt 5, 3, 2, 4; sau đó pop đến khi rỗng.',
    input: NO_INPUT, output: 'Mỗi lần push in PUSH, hoặc FULL nếu stack đầy, mỗi lần một dòng. Dòng cuối: các số lấy ra rồi đến chữ EMPTY.', note: 'Với top bắt đầu từ −1, stack đầy khi top = N−1.',
  },
  'L5-03': {
    problem: 'Cài đặt stack bằng danh sách liên kết đơn, đỉnh stack là đầu danh sách. Viết các hàm khởi tạo, isEmpty, push, pop.\n\nKiểm thử: push lần lượt 5, 3, 2 rồi pop đến khi rỗng.',
    input: NO_INPUT, output: 'Các số lấy ra rồi đến chữ EMPTY, trên một dòng.', note: 'Khi pop, phải chuyển đỉnh sang nút kế tiếp trước khi giải phóng nút cũ, nếu không sẽ mất danh sách.',
  },
  'L5-04': {
    problem: 'Viết Quick Sort không đệ quy để sắp xếp dãy tăng dần. Thay lời gọi đệ quy bằng một stack chứa các đoạn (l, r) cần sắp xếp:\n1. Push đoạn (0, n−1).\n2. Khi stack chưa rỗng: pop một đoạn, phân hoạch đoạn đó với pivot là phần tử ở giữa, được (l, j) và (i, r).\n3. Push (l, j) rồi push (i, r), chỉ push đoạn có từ 2 phần tử.',
    input: N_ARRAY, output: PARTITIONS, note: 'Các dòng trung gian phụ thuộc cách phân hoạch; điều quan trọng là dòng cuối phải đúng.', hideAnswer: true,
  },
  'L5-05': {
    problem: 'Cho số nguyên không âm N ở hệ cơ số 10. Đổi N sang hệ cơ số x (2 ≤ x ≤ 36) bằng stack: chia N liên tiếp cho x, push các số dư; sau đó pop ra để được kết quả. Các chữ số từ 10 trở lên viết bằng A, B, C, …',
    input: 'Hai số N và x.', output: 'N viết trong hệ cơ số x.',
  },
  'L5-06': {
    problem: 'Viết mỗi biểu thức trung tố (infix) sau dưới dạng hậu tố (postfix) và tiền tố (prefix):\na) A+B\nb) A*B+C\nc) A*(B+C)\nd) A-(B-(C-D))\ne) A-B-C-D\n\nSau khi làm tay, viết chương trình chuyển đổi để kiểm tra.',
    input: NO_INPUT, output: 'Mỗi dòng một biểu thức: infix | postfix | prefix.', hideAnswer: true,
  },
  'L5-07': {
    problem: 'Cho biểu thức hậu tố (RPN) gồm các số nguyên và phép toán + - * /. Tính giá trị bằng stack: gặp số thì push; gặp toán tử thì pop hai số (số lấy ra trước là toán hạng bên phải), tính rồi push kết quả.\n\nÁp dụng: 2*((3+4)-(5-6)) có dạng hậu tố 2 3 4 + 5 6 - - *. Ghi lại stack sau từng bước.',
    input: 'Biểu thức hậu tố, các thành phần cách nhau bởi dấu cách.', output: 'Giá trị biểu thức.', hideAnswer: true,
  },
  'L5-08': {
    problem: 'Chuyển biểu thức trung tố (A+B*C)/(D-(E-F)) sang hậu tố bằng stack toán tử. Lập bảng ghi ký tự đang xét, nội dung stack và chuỗi kết quả sau từng bước; sau đó viết chương trình.\n\nQuy tắc:\n• Toán hạng: ghi vào kết quả.\n• Dấu "(": push.\n• Dấu ")": pop ra kết quả đến khi gặp "(".\n• Toán tử: pop các toán tử có độ ưu tiên cao hơn hoặc bằng ra kết quả, rồi push toán tử mới.\n• Hết biểu thức: pop hết ra kết quả.',
    input: 'Một biểu thức trung tố, mỗi toán hạng một ký tự.', output: 'Biểu thức hậu tố.', hideAnswer: true,
  },
  'L5-09': {
    problem: 'Chuyển biểu thức trung tố A+(B*C-(D/E^F)*G)*H sang hậu tố bằng stack toán tử. Lập bảng theo dõi stack S và chuỗi kết quả KQ sau từng ký tự; sau đó viết chương trình.\n\nDấu ^ là lũy thừa: ưu tiên cao nhất, tiếp đến * và /, rồi + và -.',
    input: 'Một biểu thức trung tố, mỗi toán hạng một ký tự.', output: 'Biểu thức hậu tố.', hideAnswer: true,
  },
  'L5-10': {
    problem: 'Cho một hàng đợi (queue) rỗng và chuỗi thao tác: mỗi số nghĩa là enqueue số đó, dấu "-" nghĩa là dequeue.\n\nVới chuỗi 5 3 2 - - 4, hãy vẽ queue sau từng thao tác, chỉ ra front và rear. So sánh thứ tự lấy ra với stack khi dùng cùng chuỗi thao tác. Sau đó viết chương trình mô phỏng.',
    input: 'Các thao tác trên một dòng, cách nhau bởi dấu cách.', output: 'Mỗi lần dequeue in "dequeue giá_trị". Sau mỗi thao tác in "front -> rear: …" là nội dung queue từ đầu đến cuối.', hideAnswer: true,
  },
  'L5-11': {
    problem: 'Cài đặt queue bằng mảng vòng có sức chứa N: khi chỉ số đi hết mảng thì quay về 0 bằng phép % N. Viết các hàm khởi tạo, kiểm tra rỗng, kiểm tra đầy, enqueue, dequeue, front.\n\nKiểm thử với N = 3: enqueue lần lượt 5, 3, 2, 4 (số 4 bị từ chối vì đầy); dequeue một lần; enqueue 4; in front; dequeue đến khi rỗng.',
    input: NO_INPUT, output: 'Bốn lần enqueue đầu: in ENQUEUE hoặc FULL, mỗi lần một dòng.\nDòng tiếp: front=giá trị đầu.\nDòng cuối: các số lấy ra rồi đến chữ EMPTY.',
  },
  'L5-12': {
    problem: 'Cài đặt queue bằng danh sách liên kết đơn có con trỏ đầu và cuối: thêm vào cuối, lấy ra ở đầu. Viết các hàm khởi tạo, isEmpty, enqueue, dequeue, front.\n\nKiểm thử: enqueue lần lượt 5, 3, 2; sau đó lặp lại việc in front rồi dequeue đến khi rỗng.',
    input: NO_INPUT, output: 'Mỗi dòng "front=giá trị"; dòng cuối EMPTY.',
  },
  'L5-13': {
    problem: 'Mô phỏng điều phối CPU theo vòng tròn (round-robin) bằng queue. Có ba tác vụ A, B, C cần lần lượt 3, 2, 1 đơn vị thời gian. Mỗi lượt CPU lấy tác vụ ở đầu hàng đợi, chạy 1 đơn vị; nếu chưa xong thì đưa tác vụ về cuối hàng đợi.\n\nIn ra tác vụ được chạy tại từng thời điểm, bắt đầu từ 0.',
    input: NO_INPUT, output: 'Mỗi dòng "thời_điểm: tác_vụ".', note: 'Slide chỉ liệt kê ứng dụng của queue; đề này được bổ sung để bạn có bài luyện.',
  },
  // ---------- L6 ----------
  'L6-01': {
    problem: 'Cho cây nhị phân:\n\n        4\n       / \\\n      2   6\n     / \\\n    1   3\n\na) Chỉ ra nút gốc, các nút lá, các nút nhánh.\nb) Cho biết cha, con và bậc của nút 2.\nc) Cho biết mức của từng nút (gốc ở mức 0) và chiều cao của cây (tính theo số cạnh).\nd) Nếu thêm một cạnh nối nút 3 với nút 6 thì hình thu được có còn là cây không? Vì sao?\n\nSau đó viết chương trình dựng cây và in các đại lượng trên.',
    input: NO_INPUT, output: ROTATED + '\nDòng cuối: root=… nodes=… leaves=… height=…', note: 'Cây này được bổ sung thay cho hình trong slide.', hideAnswer: true,
  },
  'L6-02': {
    problem: 'Cho cây nhị phân:\n\n        4\n       / \\\n      2   6\n     / \\\n    1   3\n\na) Biểu diễn cây bằng mảng đánh chỉ số từ 1: nút ở vị trí i có con trái ở 2i và con phải ở 2i+1. Với mỗi nút, in ra con trái (L) và con phải (R).\nb) Biểu diễn cây bằng các nút liên kết có con trỏ trái, phải, rồi in cây.\nc) Với cây lệch phải n nút, cách dùng mảng tốn bao nhiêu ô nhớ?',
    input: NO_INPUT, output: 'Mỗi nút một dòng dạng "nút: L=… R=…" (bỏ qua con không có). Tiếp theo là cây. ' + ROTATED, hideAnswer: true,
  },
  'L6-03': {
    problem: 'Cho cây nhị phân:\n\n                  A\n            /           \\\n         B                 C\n       /   \\              /   \\\n     D       E          F       G\n    / \\     / \\          \\     /\n   H   I   J   K          L   M\n      /     \\            /\n     N       O          P\n\n(Con trái của I là N; con phải của J là O; F chỉ có con phải là L; con trái của L là P; G chỉ có con trái là M.)\n\nViết kết quả duyệt cây theo ba thứ tự: NLR (gốc – trái – phải), LNR (trái – gốc – phải), LRN (trái – phải – gốc). Sau đó viết chương trình kiểm tra.',
    input: NO_INPUT, output: 'Ba dòng: NLR, LNR, LRN.', hideAnswer: true,
  },
  'L6-04': {
    problem: 'Cho biểu thức: (3+1)*3/(9-5+2) - (3*(7-4)+6)\n\na) Vẽ cây biểu thức: nút lá là số, nút trong là phép toán.\nb) Tính giá trị bằng cách duyệt sau: tính cây con trái, tính cây con phải, rồi áp dụng phép toán ở nút. Viết chương trình.',
    input: NO_INPUT, output: 'Giá trị biểu thức.', hideAnswer: true,
  },
  'L6-05': {
    problem: 'Viết ba hàm đệ quy trên cây nhị phân:\na) Đếm số nút.\nb) Đếm số nút lá.\nc) Tính chiều cao, quy ước cây rỗng cao −1, cây một nút cao 0.\n\nKiểm thử với cây tìm kiếm tạo bằng cách chèn lần lượt 4, 2, 6, 1, 3.',
    input: NO_INPUT, output: 'Số nút, số lá, chiều cao trên một dòng.',
  },
  'L6-06': {
    problem: 'Tạo cây nhị phân tìm kiếm (BST) bằng cách chèn lần lượt 4, 2, 6, 1, 3, 5, 7.\na) Duyệt LNR và nhận xét thứ tự các khóa.\nb) Viết hàm tìm khóa bằng đệ quy, tìm khóa 5.\nc) Viết hàm tìm khóa bằng vòng lặp, tìm khóa 8.',
    input: NO_INPUT, output: 'Dòng 1: kết quả duyệt LNR.\nDòng 2 và 3: FOUND hoặc NOT FOUND cho hai lần tìm.', note: 'Các khóa được bổ sung thay cho hình trong slide.',
  },
  'L6-07': {
    problem: 'Chèn lần lượt các khóa 4, 6, 1, 2, 5, 7, 3 vào một BST ban đầu rỗng (khóa nhỏ hơn đi sang trái, lớn hơn đi sang phải).\n\nVẽ cây sau mỗi lần chèn và cho biết chiều cao cuối cùng. Sau đó viết chương trình kiểm tra.',
    input: 'Dòng 1: số khóa n.\nDòng 2: n khóa.', output: 'Sau mỗi lần chèn: dòng "insert khóa" rồi đến cây. Dòng cuối: height=chiều cao (tính theo cạnh).\n' + ROTATED, hideAnswer: true,
  },
  'L6-08': {
    problem: 'Chèn lần lượt các khóa 30, 12, 17, 49, 22, 65, 51, 56, 70, 68 vào một BST ban đầu rỗng (khóa nhỏ hơn đi sang trái, lớn hơn đi sang phải).\n\nVẽ cây sau mỗi lần chèn và cho biết chiều cao cuối cùng. Sau đó viết chương trình kiểm tra.',
    input: 'Dòng 1: số khóa n.\nDòng 2: n khóa.', output: 'Sau mỗi lần chèn: dòng "insert khóa" rồi đến cây. Dòng cuối: height=chiều cao (tính theo cạnh).\n' + ROTATED, hideAnswer: true,
  },
  'L6-09': {
    problem: 'Cho BST:\n\n            18\n          /    \\\n        10      30\n       /  \\    /  \\\n      5   12  23   40\n                \\\n                 25\n\nViết hàm xóa một khóa, xử lý đủ ba trường hợp:\n• Nút là lá: xóa luôn.\n• Nút có một con: nối con vào cha.\n• Nút có hai con: thay bằng khóa nhỏ nhất của cây con phải, rồi xóa khóa đó ở cây con phải.\n\nXóa lần lượt 5, 23, 18 và vẽ cây sau mỗi lần xóa.',
    input: NO_INPUT, output: 'Cây ban đầu; sau mỗi lần xóa in dòng "erase khóa" rồi đến cây.\n' + ROTATED, note: 'Cây này được bổ sung thay cho hình trong slide.', hideAnswer: true,
  },
  'L6-10': {
    problem: 'Cho BST:\n\n             50\n          /      \\\n        36        83\n       /  \\      /  \\\n     20   40   60    90\n              /  \\\n            51    70\n\nThực hiện liên tiếp trên cùng một cây, vẽ cây sau mỗi bước:\na) Xóa 51.\nb) Xóa 83.\nc) Xóa 36.\nd) Xóa nút gốc.\ne) Xóa nút gốc một lần nữa.\n\nKhi nút cần xóa có hai con, thay bằng khóa nhỏ nhất của cây con phải.',
    input: NO_INPUT, output: 'Cây ban đầu; sau mỗi lần xóa in dòng "erase khóa" (khi xóa gốc in "erase root khóa") rồi đến cây.\n' + ROTATED, note: 'Cây này được bổ sung thay cho hình trong slide.', hideAnswer: true,
  },
  'L6-11': {
    problem: 'Cho BST:\n\n            30\n          /    \\\n        15      42\n       /  \\    /  \\\n     10   20  35   50\n\nXóa 15 rồi xóa 42, vẽ cây sau mỗi bước và cho biết nút nào được chọn làm nút thế mạng. Khi nút cần xóa có hai con, thay bằng khóa nhỏ nhất của cây con phải.',
    input: NO_INPUT, output: 'Cây ban đầu; sau mỗi lần xóa in dòng "erase khóa" rồi đến cây.\n' + ROTATED, note: 'Cây này được bổ sung thay cho hình trong slide.', hideAnswer: true,
  },
  'L6-12': {
    problem: 'Viết hàm hủy toàn bộ một BST, giải phóng hết bộ nhớ: hủy cây con trái, hủy cây con phải, rồi xóa nút hiện tại (duyệt sau). Vì sao không được xóa nút hiện tại trước?\n\nKiểm thử: tạo cây bằng cách chèn 4, 2, 6; hủy cây, đặt gốc về NULL rồi in số nút còn lại.',
    input: NO_INPUT, output: 'Số nút còn lại sau khi hủy.',
  },
  'L6-13': {
    problem: 'Chèn lần lượt các khóa 1, 2, 3, 4, 5 vào một BST ban đầu rỗng.\na) Vẽ cây thu được. Cây có dạng gì, chiều cao bao nhiêu?\nb) Với n khóa chèn theo thứ tự tăng dần, thao tác tìm kiếm tốn bao nhiêu bước trong trường hợp xấu nhất?\nc) Đề xuất một thứ tự chèn khác của 1..5 để cây thấp nhất.',
    input: 'Dòng 1: số khóa n.\nDòng 2: n khóa.', output: 'Sau mỗi lần chèn: dòng "insert khóa" rồi đến cây. Dòng cuối: height=chiều cao (tính theo cạnh).\n' + ROTATED, hideAnswer: true,
  },
  // ---------- L7 ----------
  'L7-01': {
    problem: 'Cho dãy A = [12, 2, 8, 5, 1, 6, 4, 15].\n\nSắp xếp dãy tăng dần bằng đổi chỗ trực tiếp (Interchange Sort): với mỗi i từ 0 đến n−2, xét mọi j từ i+1 đến n−1; nếu A[j] < A[i] thì đổi chỗ A[i] và A[j].\n\nGhi lại dãy sau từng lượt i rồi viết chương trình.',
    input: N_ARRAY, output: PASSES, hideAnswer: true,
  },
  'L7-02': {
    problem: 'Cho dãy A = [9, 7, 4, 5, 8].\n\nMinh họa từng bước sắp xếp dãy tăng dần bằng đổi chỗ trực tiếp (Interchange Sort): với mỗi i từ 0 đến n−2, xét mọi j từ i+1 đến n−1; nếu A[j] < A[i] thì đổi chỗ A[i] và A[j].\n\nGhi i, j và dãy sau mỗi lần đổi chỗ, rồi viết chương trình kiểm tra.',
    input: N_ARRAY, output: PASSES, hideAnswer: true,
  },
  'L7-03': {
    problem: 'Cho dãy A = [12, 2, 8, 5, 1, 6, 4, 15].\n\nSắp xếp dãy tăng dần bằng chọn trực tiếp (Selection Sort): với mỗi i từ 0 đến n−2, tìm phần tử nhỏ nhất trong đoạn A[i..n−1] rồi đổi chỗ nó với A[i].\n\nGhi lại dãy sau từng lượt i rồi viết chương trình.',
    input: N_ARRAY, output: PASSES, hideAnswer: true,
  },
  'L7-04': {
    problem: 'Cho dãy A = [9, 7, 4, 4, 8].\n\nCho biết kết quả từng bước khi sắp xếp dãy tăng dần bằng chọn trực tiếp (Selection Sort): với mỗi i từ 0 đến n−2, tìm phần tử nhỏ nhất trong đoạn A[i..n−1] rồi đổi chỗ nó với A[i]. Có nhiều phần tử nhỏ nhất bằng nhau thì chọn phần tử đầu tiên.',
    input: N_ARRAY, output: PASSES, hideAnswer: true,
  },
  'L7-05': {
    problem: 'Cho dãy A = [2, 12, 8, 5, 1, 6, 4, 15].\n\nSắp xếp dãy tăng dần bằng nổi bọt (Bubble Sort): với mỗi i từ 0 đến n−2, cho j chạy từ n−1 về i+1; nếu A[j] < A[j−1] thì đổi chỗ hai phần tử đó. Sau lượt i, phần tử nhỏ nhất của đoạn chưa sắp "nổi" lên vị trí i.\n\nGhi lại dãy sau từng lượt i rồi viết chương trình.',
    input: N_ARRAY, output: PASSES, hideAnswer: true,
  },
  'L7-06': {
    problem: 'Sắp xếp dãy [9, 8, 2, 7, 4, 5, 2] tăng dần bằng nổi bọt (Bubble Sort): với mỗi i từ 0 đến n−2, cho j chạy từ n−1 về i+1; nếu A[j] < A[j−1] thì đổi chỗ.\n\nĐiền các ô còn thiếu của dãy sau lượt i = 1 (tức là sau hai lượt đầu):\n\nBan đầu    : 9  8  2  7  4  5  2\nSau lượt 2 : 2  2  ?  ?  ?  ?  ?',
    input: N_ARRAY, output: PASSES + ' Đáp án câu điền ô là dòng thứ hai.', hideAnswer: true,
  },
  'L7-07': {
    problem: 'Cho dãy A = [9, 7, 4, 3, 5].\n\nGhi kết quả từng bước khi sắp xếp dãy tăng dần bằng nổi bọt (Bubble Sort): với mỗi i từ 0 đến n−2, cho j chạy từ n−1 về i+1; nếu A[j] < A[j−1] thì đổi chỗ hai phần tử đó.',
    input: N_ARRAY, output: PASSES, hideAnswer: true,
  },
  'L7-08': {
    problem: 'Cho dãy A = [12, 2, 8, 5, 1, 6, 4, 15].\n\nSắp xếp dãy tăng dần bằng chèn trực tiếp (Insertion Sort): với mỗi i từ 1 đến n−1, lưu x = A[i], dịch các phần tử lớn hơn x trong đoạn A[0..i−1] sang phải một ô, rồi đặt x vào chỗ trống.\n\nGhi lại dãy sau từng lượt i rồi viết chương trình.',
    input: N_ARRAY, output: PASSES, hideAnswer: true,
  },
  'L7-09': {
    problem: 'Cho dãy A = [9, 7, 4, 3, 5].\n\nGhi kết quả từng bước khi sắp xếp dãy tăng dần bằng chèn trực tiếp (Insertion Sort): với mỗi i từ 1 đến n−1, lưu x = A[i], dịch các phần tử lớn hơn x trong đoạn A[0..i−1] sang phải một ô, rồi đặt x vào chỗ trống.',
    input: N_ARRAY, output: PASSES, hideAnswer: true,
  },
  'L7-10': {
    problem: 'Cho dãy A = [12, 2, 8, 5, 1, 6, 4, 15].\n\nSắp xếp dãy tăng dần bằng Quick Sort, pivot là phần tử ở giữa. Lần phân hoạch đầu tiên có l = 0, r = 7, pivot = A[3] = 5. Ghi lại i, j và dãy sau từng lần phân hoạch, rồi viết chương trình.\n\n' + HOARE,
    input: N_ARRAY, output: PARTITIONS, hideAnswer: true,
  },
  'L7-11': {
    problem: 'Cho dãy A = [8, 1, 4, 12, 2, 5, 6, 15].\n\nMinh họa từng bước sắp xếp dãy tăng dần bằng Quick Sort, pivot là phần tử ở giữa.\n\n' + HOARE,
    input: N_ARRAY, output: PARTITIONS, hideAnswer: true,
  },
  'L7-12': {
    problem: 'Cho dãy A = [5, 3, 1, 4, 2].\n\nSắp xếp dãy tăng dần bằng Heap Sort:\n1. Biến dãy thành max-heap (con của A[i] là A[2i+1] và A[2i+2]; cha luôn ≥ con).\n2. Đổi chỗ A[0] (lớn nhất) với phần tử cuối heap, giảm kích thước heap đi 1, vun lại A[0].\n3. Lặp lại bước 2 đến khi heap còn một phần tử.\n\nGhi lại dãy sau từng lần đưa phần tử lớn nhất về cuối (đã vun lại).',
    input: N_ARRAY, output: PASSES, note: 'Slide chỉ yêu cầu đọc trước về Heap Sort; đề này được bổ sung để bạn có bài luyện.', hideAnswer: true,
  },
  // ---------- L8 ----------
  'L8-01': {
    problem: 'Có hai nhóm bi, mỗi nhóm bốn viên đã xếp tăng dần theo trọng lượng. Bạn có một cái cân để so sánh hai viên. Mỗi bước, so sánh viên nhẹ nhất còn lại của hai nhóm và lấy viên nhẹ hơn đưa vào dãy kết quả; khi một nhóm hết thì đưa nốt nhóm kia vào mà không cần cân.\n\na) Cần ít nhất và nhiều nhất bao nhiêu lần cân? Cho ví dụ từng trường hợp.\nb) Áp dụng với hai nhóm [1, 3, 5, 7] và [2, 4, 6, 8].\nc) Tổng quát: trộn hai nhóm n và m viên cần nhiều nhất bao nhiêu lần cân?',
    input: NO_INPUT, output: 'Dòng 1: dãy sau khi trộn (câu b).\nDòng 2: số lần cân.', hideAnswer: true,
  },
  'L8-02': {
    problem: 'Cho dãy S = [27, 10, 12, 20, 25, 13, 15, 22].\n\nMinh họa sắp xếp trộn (Merge Sort): chia đôi dãy đến khi mỗi đoạn còn một phần tử, rồi trộn từng cặp đoạn đã có thứ tự. Vẽ sơ đồ chia và trộn, ghi lại dãy sau từng lần trộn, rồi viết chương trình.',
    input: N_ARRAY, output: MERGES, hideAnswer: true,
  },
  'L8-03': {
    problem: 'Làm trên giấy: minh họa sắp xếp trộn (Merge Sort) với dãy 10 số\n\n[21, 15, 3, 9, 21, 6, 27, 4, 10, 16]\n\nVẽ sơ đồ chia đôi và trộn, ghi lại dãy sau từng lần trộn.',
    input: N_ARRAY, output: MERGES, hideAnswer: true,
  },
  'L8-04': {
    problem: 'Cài đặt Merge Sort bằng hai danh sách con:\n• mergesort1(S): nếu S có ít hơn 2 phần tử thì dừng; chép nửa trái vào L, nửa phải vào R; gọi đệ quy cho L và R; gọi merge1(S, L, R).\n• merge1(S, L, R): trộn hai danh sách đã có thứ tự L và R ngược vào S.\n\nÁp dụng với S = [27, 10, 12, 20, 25, 13, 15, 22]. Cách này tốn thêm bao nhiêu bộ nhớ?',
    input: N_ARRAY, output: 'Danh sách con vừa được trộn sau mỗi lần trộn, mỗi lần một dòng; sau đó in thêm một dòng là dãy kết quả cuối cùng.', hideAnswer: true,
  },
  'L8-05': {
    problem: 'Cài đặt Merge Sort bằng chỉ số, không tạo danh sách con ở mỗi lần chia:\n• mergesort2(S, low, high): nếu low < high thì tính mid, gọi đệ quy cho [low, mid] và [mid+1, high], rồi gọi merge2.\n• merge2(S, low, mid, high): trộn hai đoạn S[low..mid] và S[mid+1..high] vào một danh sách tạm, rồi chép lại vào S[low..high].\n\nÁp dụng với S = [27, 10, 12, 20, 25, 13, 15, 22]. So sánh với cách dùng hai danh sách con.',
    input: N_ARRAY, output: MERGES, hideAnswer: true,
  },
  'L8-06': {
    problem: 'Có bảy viên bi trọng lượng khác nhau, trong đó một viên màu đỏ được chọn làm pivot. Chỉ dùng cân so sánh và đổi chỗ, hãy đưa các viên nhẹ hơn viên đỏ sang trái, nặng hơn sang phải.\n\na) Cần bao nhiêu lần so sánh với viên đỏ?\nb) Sau khi phân hoạch một lần, dãy đã được sắp xếp chưa? Viên nào chắc chắn đã đúng vị trí?\nc) Áp dụng với trọng lượng [15, 10, 12, 20, 25, 13, 22], viên đỏ là viên đầu tiên (15).',
    input: NO_INPUT, output: 'Dòng 1: dãy sau khi phân hoạch.\nDòng 2: pivot index=vị trí viên đỏ (từ 0) comparisons=số lần so sánh.', note: 'Thứ tự các viên trong từng bên có thể khác nhau tùy cách phân hoạch.', hideAnswer: true,
  },
  'L8-07': {
    problem: 'Cho dãy S = [15, 10, 12, 20, 25, 13, 22].\n\nMinh họa sắp xếp nhanh (Quick Sort): phân hoạch rồi gọi đệ quy cho hai bên. Ghi lại dãy sau từng lần phân hoạch, rồi viết chương trình. Pivot là phần tử ở giữa.\n\n' + HOARE,
    input: N_ARRAY, output: PARTITIONS, note: 'Nếu chọn pivot khác, các bước trung gian sẽ khác nhưng dãy cuối phải giống.', hideAnswer: true,
  },
  'L8-08': {
    problem: 'Làm trên giấy: minh họa sắp xếp nhanh (Quick Sort) với dãy 10 số\n\n[21, 15, 3, 9, 21, 6, 27, 4, 10, 16]\n\nGhi rõ bạn chọn pivot thế nào và dãy sau từng lần phân hoạch. Để đối chiếu với kết quả mẫu, chọn pivot là phần tử ở giữa.\n\n' + HOARE,
    input: N_ARRAY, output: PARTITIONS, note: 'Nếu chọn pivot khác, các bước trung gian sẽ khác nhưng dãy cuối phải giống.', hideAnswer: true,
  },
  'L8-09': {
    problem: 'Cài đặt Quick Sort với pivot là phần tử đầu đoạn (quicksort1 và partition1):\n1. pivot = a[l], j = l.\n2. Với i từ l+1 đến r: nếu a[i] < pivot thì j++ và đổi chỗ a[i], a[j].\n3. Đổi chỗ a[l], a[j]; pivot nằm đúng ở vị trí j.\n\nChạy với hai dãy và so sánh số lần phân hoạch:\na) [15, 10, 12, 20, 25, 13, 22]\nb) [25, 22, 20, 15, 13, 12, 10] (giảm dần)\n\nVì sao dãy giảm dần là trường hợp xấu? Độ phức tạp khi đó là bao nhiêu?',
    input: N_ARRAY, output: PARTITIONS, hideAnswer: true,
  },
  'L8-10': {
    problem: 'Cải tiến Quick Sort bằng pivot ngẫu nhiên (quicksort2 và partition2): chọn ngẫu nhiên một chỉ số trong [low, high], đổi phần tử đó lên đầu đoạn, rồi phân hoạch như với pivot đầu đoạn.\n\nChạy với dãy giảm dần [25, 22, 20, 15, 13, 12, 10] và so sánh số lần phân hoạch với khi luôn chọn pivot đầu đoạn. Cách này có loại bỏ hoàn toàn trường hợp xấu không?',
    input: N_ARRAY, output: PARTITIONS, note: 'Các bước trung gian thay đổi theo số ngẫu nhiên; chỉ dòng cuối phải giống.', hideAnswer: true,
  },
  // ---------- L9 ----------
  'L9-01': {
    problem: 'Tòa nhà có height tầng. Thả trứng từ tầng breaking trở lên thì vỡ, thả từ tầng thấp hơn thì không. Bạn chỉ có một quả trứng, vỡ là hết. Tìm tầng cao nhất thả trứng không vỡ.\n\nVì chỉ có một quả, phải thử tuần tự từ tầng 1 lên. Viết hàm do_experiment(floor) trả về trứng có vỡ không; thuật toán chỉ được biết kết quả qua hàm này. Nếu vỡ ngay tầng 1, đáp án là 0; nếu không vỡ ở mọi tầng, đáp án là height.',
    input: 'Hai số height và breaking (breaking = height+1 nghĩa là không tầng nào vỡ).', output: 'safe=tầng an toàn cao nhất steps=số lần thả.',
  },
  'L9-02': {
    problem: 'Cho danh sách n số nguyên S và số x. Viết hàm seq_search tìm kiếm tuần tự: trả về chỉ số của x trong S (tính từ 0), hoặc −1 nếu không có.',
    input: 'Dòng 1: n.\nDòng 2: n số nguyên.\nDòng 3: x.', output: 'Chỉ số tìm được hoặc -1.',
  },
  'L9-03': {
    problem: 'Xét thuật toán tìm kiếm tuần tự trên danh sách n phần tử khác nhau.\na) Cho biết số phép so sánh và Big-O trong trường hợp tốt nhất và xấu nhất.\nb) Lần lượt tìm mỗi phần tử trong danh sách đúng một lần. Tổng số phép so sánh là bao nhiêu?\nc) Suy ra số phép so sánh trung bình khi tìm thành công và Big-O của nó.\n\nViết chương trình nhận n và in tổng, trung bình để kiểm tra.',
    input: 'Số nguyên n.', output: 'total=tổng số so sánh average=trung bình.', hideAnswer: true,
  },
  'L9-04': {
    problem: 'Cho danh sách n số nguyên. Viết hàm find_largest trả về chỉ số (tính từ 0) của phần tử lớn nhất. Nếu có nhiều phần tử lớn nhất, lấy chỉ số đầu tiên.',
    input: N_ARRAY, output: 'Chỉ số và giá trị của phần tử lớn nhất.',
  },
  'L9-05': {
    problem: 'Tìm tầng cao nhất thả trứng không vỡ trong một tòa nhà.\na) Với một quả trứng và N tầng, cần nhiều nhất bao nhiêu lần thử? Big-O là gì?\nb) Với vô số quả trứng, có cách nào nhanh hơn không? Big-O là gì?\nc) Với đúng hai quả trứng và tòa nhà 100 tầng, cần ít nhất bao nhiêu lần thử trong trường hợp xấu nhất? Lần lượt thả quả thứ nhất ở những tầng nào?\n\nViết chương trình cho câu c với số tầng bất kỳ.',
    input: 'Số tầng của tòa nhà.', output: 'Dòng 1: two eggs worst case=số lần thử.\nDòng 2: các tầng thả quả thứ nhất (khi quả này chưa vỡ).', hideAnswer: true,
  },
  'L9-06': {
    problem: 'Tòa nhà có height tầng, thả trứng từ tầng breaking trở lên thì vỡ. Bạn có vô số quả trứng. Dùng tìm kiếm nhị phân để tìm tầng cao nhất thả trứng không vỡ:\n• low = 1, high = height; mỗi vòng thử tầng mid = (low+high)/2.\n• Trứng vỡ: tầng an toàn nằm dưới mid.\n• Trứng không vỡ: mid an toàn, thử các tầng cao hơn.',
    input: 'Hai số height và breaking.', output: 'Mỗi vòng một dòng: low high mid.\nDòng cuối: safe=tầng an toàn cao nhất steps=số lần thả.',
  },
  'L9-07': {
    problem: 'Cho danh sách S gồm n số nguyên đã sắp tăng dần và số x. Viết hàm bin_search tìm kiếm nhị phân: trả về chỉ số của x (tính từ 0), hoặc −1 nếu không có.\n\nÁp dụng với S = [11, 17, 26, 28, 37, 45, 53, 59]: lần lượt tìm x = 53, x = 37 và x = 31. Ghi lại low, high, mid ở từng vòng.',
    input: 'Dòng 1: n.\nDòng 2: n số tăng dần.\nDòng 3: x.', output: 'Mỗi vòng một dòng: low high mid.\nDòng cuối: index=chỉ số hoặc -1 steps=số vòng lặp.',
  },
  'L9-08': {
    problem: 'Xét thuật toán tìm kiếm nhị phân trên danh sách N phần tử đã sắp tăng dần.\na) Trường hợp tốt nhất xảy ra khi nào, tốn bao nhiêu vòng lặp?\nb) Sau mỗi vòng lặp, không gian tìm kiếm còn lại bao nhiêu phần tử? Sau k vòng thì sao?\nc) Suy ra số vòng lặp trong trường hợp xấu nhất và Big-O.\nd) Danh sách 1 triệu phần tử cần nhiều nhất khoảng bao nhiêu vòng?\n\nKiểm chứng bằng chương trình in low, high, mid từng vòng, với S = [11, 17, 26, 28, 37, 45, 53, 59] và x = 31 (không có trong S).',
    input: 'Dòng 1: n.\nDòng 2: n số tăng dần.\nDòng 3: x.', output: 'Mỗi vòng một dòng: low high mid.\nDòng cuối: index=chỉ số hoặc -1 steps=số vòng lặp.', hideAnswer: true,
  },
  'L9-09': {
    problem: 'Cho S = [11, 17, 26, 28, 37, 45, 53, 59]. Thêm lệnh in low, high, mid vào hàm bin_search và đếm số vòng lặp khi:\na) Tìm x = 28.\nb) Tìm x = 77.\n\nDự đoán số vòng trước khi chạy, rồi giải thích vì sao hai kết quả khác nhau.',
    input: 'Dòng 1: n.\nDòng 2: n số tăng dần.\nDòng 3: x.', output: 'Mỗi vòng một dòng: low high mid.\nDòng cuối: index=chỉ số hoặc -1 steps=số vòng lặp.', hideAnswer: true,
  },
  'L9-10': {
    problem: 'Tòa nhà có height = 100 tầng, thả trứng từ tầng breaking trở lên thì vỡ, số trứng không giới hạn. Dùng tìm kiếm nhị phân (low = 1, high = height, mid = (low+high)/2), in low, high, mid ở từng vòng và đếm số lần thả khi:\na) breaking = 50\nb) breaking = 51\n\nSo sánh với số lần thả nếu thử tuần tự từ tầng 1.',
    input: 'Hai số height và breaking.', output: 'Mỗi vòng một dòng: low high mid.\nDòng cuối: safe=tầng an toàn cao nhất steps=số lần thả.', note: 'Số vòng có thể chênh nhau 1 tùy cách viết điều kiện dừng.', hideAnswer: true,
  },
  'L9-11': {
    problem: 'Viết hàm roman_to_int đổi một số La Mã hợp lệ sang số nguyên.\n\nGiá trị ký hiệu: I = 1, V = 5, X = 10, L = 50, C = 100, D = 500, M = 1000.\n\nQuy tắc: cộng giá trị các ký hiệu từ trái sang phải; riêng ký hiệu nhỏ đứng ngay trước ký hiệu lớn hơn thì trừ đi. Ví dụ MDCLXVI = 1666, MCDXLIV = 1444.',
    input: 'Một số La Mã viết hoa.', output: 'Số nguyên tương ứng.',
  },
  'L9-12': {
    problem: 'Xếp năm cuốn sách vào giá có tám ngăn đánh số 0–7 bằng hàm băm:\n• Khóa của sách = tổng mã ASCII của tất cả ký tự trong tên (kể cả dấu cách).\n• Ngăn = khóa % 8.\n\nCác sách: "The Little Prince", "The Old Man and the Sea", "The Little Mermaid", "Beauty and the Beast", "The Last Leaf".\n\nTính khóa và ngăn của từng cuốn. Có cuốn nào trùng ngăn không? Nếu có, xử lý thế nào để không mất sách?',
    input: NO_INPUT, output: 'Mỗi sách một dòng: tên key=khóa bucket=ngăn.', hideAnswer: true,
  },
  'L9-13': {
    problem: 'Cài đặt lớp HashTable lưu tên sách, mỗi ngăn (bucket) là một danh sách:\n• Khởi tạo bảng gồm 8 ngăn rỗng.\n• hash(key): trả về key % 8.\n• put(key, value): thêm value vào ngăn hash(key).\n• get(key): trả về toàn bộ danh sách trong ngăn hash(key).\n\nKhóa của sách là tổng mã ASCII của các ký tự trong tên (kể cả dấu cách). Thêm năm cuốn "The Little Prince", "The Old Man and the Sea", "The Little Mermaid", "Beauty and the Beast", "The Last Leaf", rồi gọi get với khóa của "The Last Leaf".\n\nVì sao kết quả có thể gồm nhiều hơn một cuốn?',
    input: NO_INPUT, output: 'Mỗi dòng tên một cuốn sách trong ngăn tìm được.', hideAnswer: true,
  },
};
