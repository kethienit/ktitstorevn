export type CorpusMode = 'vi-words' | 'vi-paragraphs' | 'en-words' | 'code';

const VI_COMMON_WORDS: string[] = `
người không những trong được cũng nhưng nhiều thời gian cuộc sống công việc học tập phát triển
thế giới việt nam gia đình bạn bè hạnh phúc thành công tương lai hiện tại quá khứ hôm nay
ngày mai tuần sau tháng trước năm mới buổi sáng buổi trưa buổi chiều buổi tối ban đêm mùa xuân
mùa hạ mùa thu mùa đông trời nắng mưa rào gió mát mây trắng biển xanh núi cao rừng sâu
thành phố quê hương con đường ngôi nhà căn phòng cửa sổ bàn phím màn hình máy tính điện thoại
ứng dụng phần mềm mạng lưới dữ liệu bảo mật tốc độ chính xác hiệu quả tiện ích công cụ
sản phẩm dịch vụ khách hàng chất lượng uy tín giá trị tiết kiệm đầu tư tài chính ngân hàng
tiền bạc hóa đơn chuyển khoản thanh toán mua sắm siêu thị cửa hàng trực tuyến giao hàng nhanh chóng
sức khỏe thể thao chạy bộ bơi lội ngủ đủ ăn uống khoa học tinh thần thoải mái lạc quan
kiến thức kỹ năng kinh nghiệm sáng tạo tư duy logic giải pháp vấn đề mục tiêu kế hoạch
đồng đội hợp tác chia sẻ lắng nghe thấu hiểu tôn trọng trung thực trách nhiệm kiên trì nỗ lực
thử thách cơ hội thay đổi thích nghi tiến bộ vượt bậc đột phá dẫn đầu xu hướng hiện đại
âm nhạc phim ảnh sách báo nghệ thuật thiết kế nhiếp ảnh du lịch khám phá trải nghiệm mới mẻ
cà phê trà sữa cơm nhà phở bò bánh mì bún chả hải sản trái cây rau xanh nước lọc
xe máy ô tô máy bay tàu hỏa xe buýt giao thông an toàn bản đồ định vị hành trình
sinh viên học sinh giáo viên kỹ sư lập trình bác sĩ doanh nhân nhân viên quản lý lãnh đạo
mùa thi bài tập dự án báo cáo thuyết trình phỏng vấn hồ sơ chứng chỉ ngoại ngữ tiếng anh
tự tin bình tĩnh tập trung kỷ luật chủ động linh hoạt nhạy bén tỉ mỉ cẩn thận gọn gàng
đơn giản dễ dàng rõ ràng minh bạch tự nhiên thân thiện ấm áp tươi vui rạng rỡ dịu dàng
bắt đầu tiếp tục hoàn thành kiểm tra đánh giá cải thiện tối ưu cập nhật nâng cấp mở rộng
tìm kiếm tra cứu so sánh lựa chọn quyết định thực hiện duy trì bảo vệ xây dựng kết nối
`.trim().split(/\s+/);

const VI_PARAGRAPHS: string[] = [
  'Kỹ năng gõ phím mười ngón không chỉ giúp tiết kiệm hàng trăm giờ làm việc mỗi năm mà còn giữ cho dòng suy nghĩ của bạn trôi chảy liên tục mà không bị ngắt quãng bởi việc phải nhìn xuống bàn phím.',
  'Buổi sáng ở Sài Gòn thường bắt đầu rất sớm với tiếng xe cộ rộn ràng, mùi cà phê sữa đá thơm lừng bên góc phố và những nụ cười thân quen của người dân lao động.',
  'Công nghệ trí tuệ nhân tạo đang thay đổi nhanh chóng cách con người học tập, sáng tạo và giải quyết vấn đề, nhưng tư duy phản biện cùng sự tò mò vẫn luôn là lợi thế lớn nhất.',
  'Lãi kép được xem là kỳ quan thứ tám của thế giới hiện đại; chỉ cần duy trì thói quen tích lũy đều đặn từng khoản nhỏ mỗi tháng, thời gian sẽ biến chúng thành nguồn tài sản vững chắc.',
  'Một giao diện tốt giống như một câu chuyện được kể mạch lạc: người dùng không cần đọc hướng dẫn dài dòng vẫn biết chính xác mình cần bấm vào đâu để hoàn thành công việc.',
  'Học lập trình không phải là ghi nhớ thuộc lòng mọi cú pháp của ngôn ngữ, mà là rèn luyện khả năng chia nhỏ một bài toán lớn thành từng bước đơn giản và kiểm chứng cẩn thận.',
  'Khi mua sắm tại siêu thị hay trên sàn thương mại điện tử, việc quy đổi nhanh đơn giá theo từng trăm mililít hoặc từng trăm gam giúp bạn dễ dàng nhận ra đâu mới là lựa chọn thực sự tiết kiệm.',
  'Giữ cho không gian làm việc gọn gàng, uống đủ nước và đứng dậy vận động nhẹ sau mỗi một tiếng ngồi máy tính là những thói quen đơn giản nhưng mang lại hiệu quả bất ngờ cho sức khỏe.',
  'Tết Nguyên Đán là dịp đặc biệt nhất trong năm để những người con xa quê trở về sum họp bên mâm cơm gia đình, cùng nhau nhìn lại hành trình đã qua và gửi gắm hy vọng cho năm mới bình an.',
  'Sự khác biệt giữa người thành công và người bỏ cuộc thường không nằm ở xuất phát điểm, mà nằm ở sự kiên nhẫn lặp lại những hành động đúng đắn mỗi ngày ngay cả khi chưa thấy kết quả ngay.',
  'Đọc sách mỗi tối hai mươi phút trước khi ngủ giúp mở rộng vốn từ vựng, làm dịu tâm trí sau một ngày làm việc căng thẳng và cải thiện chất lượng giấc ngủ rõ rệt.',
  'An toàn thông tin cá nhân trên môi trường mạng bắt đầu từ những việc nhỏ nhất như đặt mật khẩu mạnh, bật xác thực hai lớp và luôn kiểm tra kỹ địa chỉ trang web trước khi đăng nhập.',
  'Một bản kế hoạch chi tiêu rõ ràng giúp bạn làm chủ đồng tiền thay vì để những khoản mua sắm ngẫu hứng cuối tháng làm xáo trộn mục tiêu tài chính dài hạn.',
  'Hà Nội những ngày cuối thu mang vẻ đẹp trầm lắng với hàng cây thay lá vàng, hương hoa sữa thoang thoảng trong gió nhẹ và nhịp sống chậm rãi bên hồ Hoàn Kiếm.',
  'Luyện gõ phím hiệu quả đòi hỏi bạn ưu tiên độ chính xác trên chín mươi lăm phần trăm trước khi cố gắng tăng tốc, bởi sửa một lỗi sai luôn tốn nhiều thời gian hơn gõ đúng ngay từ đầu.',
  'Mỗi công cụ nhỏ được xây dựng chỉn chu và miễn phí có thể giúp hàng nghìn người tiết kiệm vài phút mỗi ngày, và chính giá trị thực tế đó tạo nên uy tín bền vững cho một sản phẩm số.',
];

const EN_COMMON_WORDS: string[] = `
the be to of and a in that have I it for not on with he as you do at this but his by from
they we say her she or an will my one all would there their what so up out if about who get
which go me when make can like time no just him know take people into year your good some
could them see other than then now look only come its over think also back after use two how
our work first well way even new want because any these give day most us great between need
large often hand high place hold turn follow act why ask men change went light kind off house
picture try again animal point mother world near build self earth father head stand own page
should country found answer school grow study still learn plant cover food sun four thought
let keep eye never last door city tree cross since hard start might story saw far sea draw
left late run while press close night real life few north open seem together next white begin
walk example ease paper group always music those both mark book letter until mile river car
feet care second enough plain usual young ready above ever red list though feel talk bird
soon body dog family direct pose leave song measure state product black short numeral class
wind question happen complete ship area half rock order fire south problem piece told knew
pass top whole king space heard best hour better true during hundred remember step early west
ground interest reach fast verb sing listen six table travel less morning ten simple several
vowel toward war lay against pattern slow center love person money serve appear road map rain
rule govern pull cold notice voice energy hunt probable bed brother egg ride cell believe
pick sudden count square reason length represent art subject region size vary settle speak
weight general ice matter circle pair include divide syllable felt grand ball yet wave drop
heart present heavy dance engine position arm wide sail material fraction forest sit race
window store summer train sleep prove lone leg exercise wall catch mount wish sky board joy
winter written wild instrument kept glass grass cow job edge sign visit past soft fun bright
`.trim().split(/\s+/);

const CODE_SNIPPETS: string[] = [
  'const total = items.reduce((sum, item) => sum + item.price * item.qty, 0);',
  'export async function fetchJson<T>(url: string): Promise<T> { const res = await fetch(url); return res.json(); }',
  'function debounce(fn, delay = 300) { let timer; return (...args) => { clearTimeout(timer); timer = setTimeout(() => fn(...args), delay); }; }',
  'def quick_sort(arr): return arr if len(arr) <= 1 else quick_sort([x for x in arr[1:] if x < arr[0]]) + [arr[0]] + quick_sort([x for x in arr[1:] if x >= arr[0]])',
  'const unique = Array.from(new Set(users.map((u) => u.email.trim().toLowerCase())));',
  'interface ApiResponse<T> { status: number; data: T | null; error?: string; }',
  'for (let i = 0; i < matrix.length; i++) { console.log(matrix[i].join(", ")); }',
  'const isValid = email.includes("@") && password.length >= 8 && !/\s/.test(password);',
  'const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));',
  'async def get_balance(user_id: int) -> float: return round(await db.query(user_id), 2)',
];

const PUNCT = ['.', ',', ',', '?', '!'];

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function generateTestWords(opts: {
  corpus: CorpusMode;
  targetCount: number;
  withPunctuation: boolean;
  withNumbers: boolean;
}): string[] {
  const { corpus, targetCount, withPunctuation, withNumbers } = opts;
  const needed = Math.max(25, targetCount);

  if (corpus === 'vi-paragraphs') {
    const shuffled = shuffle(VI_PARAGRAPHS);
    const words: string[] = [];
    let idx = 0;
    while (words.length < needed) {
      words.push(...shuffled[idx % shuffled.length].split(/\s+/));
      idx++;
    }
    return words.slice(0, needed);
  }

  if (corpus === 'code') {
    const shuffled = shuffle(CODE_SNIPPETS);
    const words: string[] = [];
    let idx = 0;
    while (words.length < needed) {
      words.push(...shuffled[idx % shuffled.length].split(/\s+/));
      idx++;
    }
    return words.slice(0, needed);
  }

  const bank = corpus === 'vi-words' ? VI_COMMON_WORDS : EN_COMMON_WORDS;
  const words: string[] = [];
  let pool = shuffle(bank);
  let pIdx = 0;

  while (words.length < needed) {
    if (withNumbers && Math.random() < 0.12) {
      words.push(String(Math.floor(Math.random() * 990) + 10));
      continue;
    }
    if (pIdx >= pool.length) {
      pool = shuffle(bank);
      pIdx = 0;
    }
    let w = pool[pIdx++];
    if (withPunctuation && Math.random() < 0.18) {
      const sym = PUNCT[Math.floor(Math.random() * PUNCT.length)];
      w = `${w}${sym}`;
    }
    words.push(w);
  }

  return words.slice(0, needed);
}
