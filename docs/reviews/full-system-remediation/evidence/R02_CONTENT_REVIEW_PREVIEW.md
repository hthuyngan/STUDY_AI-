# R02 — Content Manager & Project Owner Review Preview

- **Tổng câu hỏi published đủ điều kiện kỹ thuật (`StudyAIDb`)**: **678** câu trên **13/19** bài học.
- **6 bài học chưa có câu hỏi published**: `les_math12_c1_b3`, `les_math12_c1_b4`, `les_math12_c1_b5`, `les_math12_c5_b2`, `les_math12_c5_b3`, `les_math12_c5_b4` (đã chuẩn hóa 6 câu hỏi nháp mới tương ứng trong `r02-content-manager-review-queue-normalized.json`).
- **Bảo toàn**: Giữ nguyên 34 assessment cũ, 233+ câu hỏi draft và toàn bộ lịch sử bài làm.

## Phần A — 6 câu hỏi mới (đã chuẩn hóa LaTeX & phân bố vị trí đáp án)

### Câu 1: `r02_draft_c1_b3_001` — Giá trị lớn nhất và nhỏ nhất của hàm số (`les_math12_c1_b3`)
- **Độ khó**: `easy` | **Vị trí đáp án đúng**: `A`
- **Đề bài**: Giá trị lớn nhất của hàm số $f(x)=x^2-4x+1$ trên đoạn $[0;3]$ bằng bao nhiêu?
  - A. $1$ **(Đúng)**
  - B. $-3$
  - C. $-2$
  - D. $3$
- **Lời giải**: Ta có $f'(x)=2x-4$, nên điểm tới hạn trong đoạn là $x=2$. Tính tại hai đầu mút và điểm tới hạn: $f(0)=1$, $f(2)=-3$, $f(3)=-2$. Vì vậy giá trị lớn nhất là $1$.

### Câu 2: `r02_draft_c1_b4_001` — Đường tiệm cận của đồ thị hàm số (`les_math12_c1_b4`)
- **Độ khó**: `medium` | **Vị trí đáp án đúng**: `B`
- **Đề bài**: Đồ thị hàm số $y=\frac{x^2+1}{x-1}$ có tiệm cận đứng và tiệm cận xiên nào?
  - A. $x=-1$ và $y=x-1$
  - B. $x=1$ và $y=x+1$ **(Đúng)**
  - C. $x=1$ và $y=x-1$
  - D. $x=-1$ và $y=x+1$
- **Lời giải**: Chia đa thức được $\frac{x^2+1}{x-1}=x+1+\frac{2}{x-1}$. Do đó mẫu bằng 0 tại $x=1$ với tử khác 0 nên có tiệm cận đứng $x=1$; phần dư tiến về 0 khi $x\to\pm\infty$, nên tiệm cận xiên là $y=x+1$.

### Câu 3: `r02_draft_c1_b5_001` — Khảo sát sự biến thiên và vẽ đồ thị hàm số (`les_math12_c1_b5`)
- **Độ khó**: `medium` | **Vị trí đáp án đúng**: `C`
- **Đề bài**: Hàm số $f(x)=x^3-3x$ đồng biến trên những khoảng nào?
  - A. $(-∞;1)$
  - B. $(-1;1)$
  - C. $(-∞;-1)$ và $(1;+∞)$ **(Đúng)**
  - D. $(-1;+∞)$
- **Lời giải**: $f'(x)=3x^2-3=3(x-1)(x+1)$. Đạo hàm dương khi $x<-1$ hoặc $x>1$, và âm khi $-1<x<1$. Vậy hàm số đồng biến trên $(-∞;-1)$ và $(1;+∞)$.

### Câu 4: `r02_draft_c5_b2_001` — Phương trình đường thẳng trong không gian (`les_math12_c5_b2`)
- **Độ khó**: `easy` | **Vị trí đáp án đúng**: `D`
- **Đề bài**: Đường thẳng đi qua $A(1;-2;0)$ và có vectơ chỉ phương $\vec u=(2;1;-3)$ có phương trình tham số nào?
  - A. $x=2+ t,\ y=1-2t,\ z=-3t$
  - B. $x=1+t,\ y=-2+2t,\ z=-3t$
  - C. $x=1+2t,\ y=-2-t,\ z=3t$
  - D. $x=1+2t,\ y=-2+t,\ z=-3t$ **(Đúng)**
- **Lời giải**: Phương trình tham số có dạng $x=x_A+2t,\ y=y_A+t,\ z=z_A-3t$. Thay tọa độ $A(1;-2;0)$ thu được $x=1+2t,\ y=-2+t,\ z=-3t$, với $t\in\mathbb R$.

### Câu 5: `r02_draft_c5_b3_001` — Công thức tính góc trong không gian (`les_math12_c5_b3`)
- **Độ khó**: `medium` | **Vị trí đáp án đúng**: `B`
- **Đề bài**: Đường thẳng có vectơ chỉ phương $\vec u=(1;2;2)$ và mặt phẳng có vectơ pháp tuyến $\vec n=(2;-1;2)$. Sin của góc nhọn giữa đường thẳng và mặt phẳng bằng bao nhiêu?
  - A. $\frac{1}{3}$
  - B. $\frac{4}{9}$ **(Đúng)**
  - C. $\frac{2}{3}$
  - D. $\frac{8}{9}$
- **Lời giải**: Ta có $\vec u\cdot\vec n=1\cdot2+2\cdot(-1)+2\cdot2=4$, $|\vec u|=3$, $|\vec n|=3$. Công thức góc giữa đường thẳng và mặt phẳng cho $\sin\varphi=\frac{|\vec u\cdot\vec n|}{|\vec u||\vec n|}=\frac{4}{9}$.

### Câu 6: `r02_draft_c5_b4_001` — Phương trình mặt cầu (`les_math12_c5_b4`)
- **Độ khó**: `easy` | **Vị trí đáp án đúng**: `C`
- **Đề bài**: Mặt cầu $x^2+y^2+z^2-4x+2y-6z-2=0$ có tâm và bán kính nào?
  - A. $I(2;-1;3), R=\sqrt{14}$
  - B. $I(-2;1;-3), R=4$
  - C. $I(2;-1;3), R=4$ **(Đúng)**
  - D. $I(-2;1;-3), R=\sqrt{14}$
- **Lời giải**: Hoàn thành bình phương: $(x-2)^2+(y+1)^2+(z-3)^2=16$. Vậy tâm là $I(2;-1;3)$ và bán kính $R=4$.

## Phần B — Nhóm Assessment thay thế quy mô nhỏ đề xuất duyệt trước (từ 683 câu published)

### [R02 Đề xuất] Kiểm tra Bài 1: Tính đơn điệu của hàm số (`les_math12_c1_b1`)
- **ID câu hỏi đề xuất (5 câu)**: `q_m12_c1_exp_mc_01, q_v12_c1_mc_003, q_v12_c1_mc_006, q_v12_c1_mc_009, q_v12_c1_mc_012`
  1. `q_m12_c1_exp_mc_01` (multiple-choice, medium): Giá trị cực tiểu của hàm số $y = x^3 - 3x^2 + 4$ bằng bao nhiêu? — **Đáp án**: `$0$`
  2. `q_v12_c1_mc_003` (multiple-choice, easy): Tính đạo hàm của hàm số $y = 4x^3 - 1x^2 + 2x$ tại điểm $x = 2$. — **Đáp án**: `$46$`
  3. `q_v12_c1_mc_006` (multiple-choice, easy): Tính đạo hàm của hàm số $y = 7x^3 - 1x^2 + 2x$ tại điểm $x = 2$. — **Đáp án**: `$82$`
  4. `q_v12_c1_mc_009` (multiple-choice, easy): Tính đạo hàm của hàm số $y = 3x^3 - 2x^2 + 2x$ tại điểm $x = 2$. — **Đáp án**: `$30$`
  5. `q_v12_c1_mc_012` (multiple-choice, easy): Tính đạo hàm của hàm số $y = 6x^3 - 2x^2 + 2x$ tại điểm $x = 2$. — **Đáp án**: `$66$`

### [R02 Đề xuất] Kiểm tra Bài 6: Vectơ trong không gian (`les_math12_c2_b1`)
- **ID câu hỏi đề xuất (5 câu)**: `q_v12_c2_mc_003, q_v12_c2_mc_006, q_v12_c2_mc_009, q_v12_c2_mc_012, q_v12_c2_mc_015`
  1. `q_v12_c2_mc_003` (multiple-choice, easy): Trong không gian$Oxyz$, cho $\vec{u}=(4; 1; 1)$ và $\vec{v}=(2; 0; 2)$. Tính tích vô hướng $\vec{u}\cdot\vec{v}$. — **Đáp án**: `$10$`
  2. `q_v12_c2_mc_006` (multiple-choice, easy): Trong không gian $Oxyz$, cho $\vec{u}=(2; 2; 1)$ và $\vec{v}=(1; 0; 2)$. Tính tích vô hướng $\vec{u}\cdot\vec{v}$. — **Đáp án**: `$4$`
  3. `q_v12_c2_mc_009` (multiple-choice, easy): Trong không gian $Oxyz$, cho $\vec{u}=(5; 2; 1)$ và $\vec{v}=(4; 0; 2)$. Tính tích vô hướng $\vec{u}\cdot\vec{v}$. — **Đáp án**: `$22$`
  4. `q_v12_c2_mc_012` (multiple-choice, easy): Trong không gian $Oxyz$, cho $\vec{u}=(3; 3; 1)$ và $\vec{v}=(3; 0; 2)$. Tính tích vô hướng $\vec{u}\cdot\vec{v}$. — **Đáp án**: `$11$`
  5. `q_v12_c2_mc_015` (multiple-choice, easy): Trong không gian $Oxyz$, cho $\vec{u}=(1; 4; 1)$ và $\vec{v}=(2; 0; 2)$. Tính tích vô hướng $\vec{u}\cdot\vec{v}$. — **Đáp án**: `$4$`

### [R02 Đề xuất] Kiểm tra Bài 11: Nguyên hàm (`les_math12_c4_b1`)
- **ID câu hỏi đề xuất (5 câu)**: `q_v12_c4_mc_003, q_v12_c4_mc_006, q_v12_c4_mc_009, q_v12_c4_mc_012, q_v12_c4_mc_015`
  1. `q_v12_c4_mc_003` (multiple-choice, easy): Tính tích phân $I = \int_0^{2} (12x^2 + 2x)\,dx$. — **Đáp án**: `$36$`
  2. `q_v12_c4_mc_006` (multiple-choice, easy): Tính tích phân $I = \int_0^{2} (3x^2 +4x)\,dx$. — **Đáp án**: `$16$`
  3. `q_v12_c4_mc_009` (multiple-choice, easy): Tính tích phân $I = \int_0^{2} (12x^2 + 4x)\,dx$. — **Đáp án**: `$40$`
  4. `q_v12_c4_mc_012` (multiple-choice, easy): Tính tích phân $I = \int_0^{2} (3x^2 + 6x)\,dx$. — **Đáp án**: `$20$`
  5. `q_v12_c4_mc_015` (multiple-choice, easy): Tính tích phân $I = \int_0^{2} (12x^2 + 6x)\,dx$. — **Đáp án**: `$44$`

### [R02 Đề xuất] Kiểm tra Bài 14: Phương trình mặt phẳng (`les_math12_c5_b1`)
- **ID câu hỏi đề xuất (5 câu)**: `q_v12_c5_sa_001, q_v12_c5_sa_002, q_v12_c5_sa_003, q_v12_c5_sa_004, q_v12_c5_sa_005`
  1. `q_v12_c5_sa_001` (short-answer, hard): Mặt phẳng $(P): x + 2y + 3z - m = 0$ đi qua điểm $M(2; 1; 1)$. Tìm $m$. — **Đáp án**: `7`
  2. `q_v12_c5_sa_002` (short-answer, hard): Mặt phẳng $(P): x + 2y + 3z - m = 0$ đi qua điểm $M(3; 1; 1)$. Tìm $m$. — **Đáp án**: `8`
  3. `q_v12_c5_sa_003` (short-answer, hard): Mặt phẳng $(P): x + 2y + 3z - m = 0$ đi qua điểm $M(4; 1; 1)$. Tìm $m$. — **Đáp án**: `9`
  4. `q_v12_c5_sa_004` (short-answer, hard): Mặt phẳng $(P): x + 2y + 3z - m = 0$ đi qua điểm $M(5; 1; 1)$. Tìm $m$. — **Đáp án**: `10`
  5. `q_v12_c5_sa_005` (short-answer, hard): Mặt phẳng $(P): x + 2y + 3z - m = 0$ đi qua điểm $M(6; 1; 1)$. Tìm $m$. — **Đáp án**: `11`

### [R02 Đề xuất] Kiểm tra Bài 18: Xác suất có điều kiện (`les_math12_c6_b1`)
- **ID câu hỏi đề xuất (5 câu)**: `q_v12_c6_mc_002, q_v12_c6_mc_004, q_v12_c6_mc_006, q_v12_c6_mc_008, q_v12_c6_mc_010`
  1. `q_v12_c6_mc_002` (multiple-choice, easy): Cho $P(B) = \frac{5}{10}$ và $P(A\cap B) = \frac{1}{10}$. Tính xác suất có điều kiện $P(A|B)$. — **Đáp án**: `$1/5$`
  2. `q_v12_c6_mc_004` (multiple-choice, easy): Cho $P(B) = \frac{3}{10}$ và $P(A\cap B) = \frac{1}{10}$. Tính xác suất có điều kiện $P(A|B)$. — **Đáp án**: `$1/3$`
  3. `q_v12_c6_mc_006` (multiple-choice, easy): Cho $P(B) = \frac{5}{10}$ và $P(A\cap B) = \frac{1}{10}$. Tính xác suất có điều kiện $P(A|B)$. — **Đáp án**: `$1/5$`
  4. `q_v12_c6_mc_008` (multiple-choice, easy): Cho $P(B) = \frac{3}{10}$ và $P(A\cap B) = \frac{1}{10}$. Tính xác suất có điều kiện $P(A|B)$. — **Đáp án**: `$1/3$`
  5. `q_v12_c6_mc_010` (multiple-choice, easy): Cho $P(B) = \frac{5}{10}$ và $P(A\cap B) = \frac{1}{10}$. Tính xác suất có điều kiện $P(A|B)$. — **Đáp án**: `$1/5$`
