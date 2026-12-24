export type WishCategory =
  | 'family'
  | 'parents'
  | 'friends'
  | 'love'
  | 'colleagues'
  | 'teachers'
  | 'partners'
  | 'funny'
  | 'cute'
  | 'inspiring'

export interface Wish {
  id: number
  category: WishCategory
  text: string
}

export interface CategoryMeta {
  id: WishCategory
  label: string
  badge: string
  gradient: string
  accent: string
  motif: string
}

export const CATEGORY_META: Record<WishCategory, CategoryMeta> = {
  family: {
    id: 'family',
    label: 'Gia đình',
    badge: 'Ấm áp Gia đình',
    gradient: 'linear-gradient(155deg, #8e1b1b 0%, #5c0f16 55%, #3a090e 100%)',
    accent: '#FFD700',
    motif: '✦ Sum vầy & Yêu thương ✦',
  },
  parents: {
    id: 'parents',
    label: 'Bố mẹ',
    badge: 'Kính chúc Bố mẹ',
    gradient: 'linear-gradient(155deg, #7c2d12 0%, #531a0d 55%, #341008 100%)',
    accent: '#FDE68A',
    motif: '✦ Hiếu thảo & Bình an ✦',
  },
  friends: {
    id: 'friends',
    label: 'Bạn bè',
    badge: 'Gửi Bạn thân',
    gradient: 'linear-gradient(155deg, #0d5c50 0%, #073b36 55%, #042422 100%)',
    accent: '#5EEAD4',
    motif: '✦ Rực rỡ & Gắn kết ✦',
  },
  love: {
    id: 'love',
    label: 'Người yêu',
    badge: 'Ngọt ngào Người thương',
    gradient: 'linear-gradient(155deg, #831843 0%, #581031 55%, #36081d 100%)',
    accent: '#F9A8D4',
    motif: '✦ Tình yêu Đêm đông ✦',
  },
  colleagues: {
    id: 'colleagues',
    label: 'Đồng nghiệp',
    badge: 'Chúc Đồng nghiệp',
    gradient: 'linear-gradient(155deg, #134074 0%, #0b294d 55%, #071931 100%)',
    accent: '#7DD3FC',
    motif: '✦ Đồng hành & Bứt phá ✦',
  },
  teachers: {
    id: 'teachers',
    label: 'Thầy cô',
    badge: 'Tri ân Thầy cô',
    gradient: 'linear-gradient(155deg, #0f4c3a 0%, #083326 55%, #041f18 100%)',
    accent: '#FDE047',
    motif: '✦ Tri ân & Kính trọng ✦',
  },
  partners: {
    id: 'partners',
    label: 'Khách hàng & Đối tác',
    badge: 'Trân trọng Đối tác',
    gradient: 'linear-gradient(155deg, #1e293b 0%, #0f1b2e 55%, #070e1c 100%)',
    accent: '#FFD700',
    motif: '✦ Thịnh vượng & Hợp tác ✦',
  },
  funny: {
    id: 'funny',
    label: 'Hài hước, dí dỏm',
    badge: 'Vui nhộn Noel',
    gradient: 'linear-gradient(155deg, #6d28d9 0%, #43188c 55%, #260d54 100%)',
    accent: '#FDE047',
    motif: '✦ Cười hết cỡ Đêm Noel ✦',
  },
  cute: {
    id: 'cute',
    label: 'Ngắn gọn, dễ thương',
    badge: 'Ngọt xỉu & Dễ thương',
    gradient: 'linear-gradient(155deg, #9d174d 0%, #6b1348 55%, #3f0c32 100%)',
    accent: '#FBCFE8',
    motif: '✦ Nhỏ xinh & Ấm lòng ✦',
  },
  inspiring: {
    id: 'inspiring',
    label: 'Ý nghĩa & Truyền cảm hứng',
    badge: 'Ánh sáng & Hy vọng',
    gradient: 'linear-gradient(155deg, #1d3557 0%, #24194d 55%, #0c142c 100%)',
    accent: '#93C5FD',
    motif: '✦ Kỳ diệu & Vững bước ✦',
  },
}

export const CATEGORIES: { id: WishCategory | 'all'; label: string }[] = [
  { id: 'all', label: 'Tất cả (65)' },
  { id: 'family', label: 'Gia đình' },
  { id: 'parents', label: 'Bố mẹ' },
  { id: 'friends', label: 'Bạn bè' },
  { id: 'love', label: 'Người yêu' },
  { id: 'colleagues', label: 'Đồng nghiệp' },
  { id: 'teachers', label: 'Thầy cô' },
  { id: 'partners', label: 'Khách hàng & Đối tác' },
  { id: 'funny', label: 'Hài hước, dí dỏm' },
  { id: 'cute', label: 'Ngắn gọn, dễ thương' },
  { id: 'inspiring', label: 'Ý nghĩa & Truyền cảm hứng' },
]

export const FEATURED_WISH =
  'Chúc bạn một mùa Giáng sinh an lành, hạnh phúc và tràn ngập yêu thương. Mong rằng mọi điều tốt đẹp nhất sẽ đến với bạn và những người thân yêu!'

/** 65 lời chúc Giáng sinh tiếng Việt tự nhiên, giàu cảm xúc, hoàn toàn không trùng lặp. */
export const WISHES: Wish[] = [
  // 1. GIA ĐÌNH (7 câu)
  {
    id: 1,
    category: 'family',
    text: 'Dù đi bao xa, con đường nào cũng dẫn về mái ấm của mình. Chúc cả gia đình một mùa Giáng sinh bình yên, cây thông nhỏ trong phòng khách luôn sáng rực như tiếng cười sum vầy của chúng ta.',
  },
  {
    id: 2,
    category: 'family',
    text: 'Chúc nhà mình đêm Noel thật ấm cúng: nồi lẩu nghi ngút khói, câu chuyện râm ran không dứt và trái tim ai cũng ngập tràn sự chở che.',
  },
  {
    id: 3,
    category: 'family',
    text: 'Giáng sinh đẹp nhất không nằm ở hộp quà đắt tiền, mà ở khoảnh khắc cả nhà ngồi sát bên nhau nghe tiếng chuông ngân. Chúc mọi người thân yêu luôn khỏe mạnh và bình an.',
  },
  {
    id: 4,
    category: 'family',
    text: 'Chúc anh chị em mình năm nay bớt bận rộn một chút, thương nhau nhiều hơn một chút, để mùa đông nào cũng có những buổi tối quây quần đến khuya.',
  },
  {
    id: 5,
    category: 'family',
    text: 'Mong ánh sao đêm Thánh soi sáng từng góc nhỏ trong ngôi nhà của chúng ta, xua tan mọi mệt mỏi năm cũ và mang về một năm mới thật đủ đầy.',
  },
  {
    id: 6,
    category: 'family',
    text: 'Cảm ơn gia đình vì đã luôn là điểm tựa dịu dàng nhất mỗi khi cuộc sống ngoài kia trở lạnh. Merry Christmas đến tất cả những người tôi thương nhất trên đời!',
  },
  {
    id: 7,
    category: 'family',
    text: 'Chúc ông bà, cô chú và cả đại gia đình một mùa Giáng sinh an khang, rộn ràng tiếng trẻ thơ và lúc nào cũng giữ mãi ngọn lửa yêu thương.',
  },

  // 2. BỐ MẸ (6 câu)
  {
    id: 8,
    category: 'parents',
    text: 'Gửi bố mẹ yêu thương: cảm ơn bố mẹ vì đã luôn là ngọn lửa ấm nhất trong mọi mùa đông của con. Chúc bố mẹ một Giáng sinh thật khỏe, thật vui và ngủ thật ngon mỗi tối.',
  },
  {
    id: 9,
    category: 'parents',
    text: 'Con có thể đi khắp nơi ngắm đèn hoa lộng lẫy, nhưng ánh đèn ấm áp nhất vẫn là ánh sáng từ căn bếp của mẹ và nụ cười hiền của bố. Chúc bố mẹ Giáng sinh an lành!',
  },
  {
    id: 10,
    category: 'parents',
    text: 'Mùa đông năm nay con chỉ ước một điều thật giản dị: bố mẹ luôn mạnh khỏe, bớt lo toan cho con cái và dành thêm thời gian tận hưởng những ngày thảnh thơi.',
  },
  {
    id: 11,
    category: 'parents',
    text: 'Cảm ơn bố mẹ đã âm thầm làm ông già Noel suốt cả tuổi thơ của con. Giáng sinh này, mong con có thể mang lại cho bố mẹ thật nhiều niềm vui và tự hào.',
  },
  {
    id: 12,
    category: 'parents',
    text: 'Chúc bố mẹ đón đêm Giáng sinh thật ấm áp, sức khỏe dồi dào, tinh thần phơi phới và luôn ở bên con qua thật nhiều mùa tuyết nữa nhé!',
  },
  {
    id: 13,
    category: 'parents',
    text: 'Dù đôi khi con ít nói lời yêu thương, nhưng trong tim con bố mẹ luôn là món quà quý giá nhất cuộc đời. Merry Christmas bố mẹ kính yêu!',
  },

  // 3. BẠN BÈ (7 câu)
  {
    id: 14,
    category: 'friends',
    text: 'Cảm ơn cậu vì đã luôn ở đây lắng nghe, chia sẻ và cùng tớ đi qua một năm đầy thăng trầm. Chúc cậu Giáng sinh rực rỡ và nhận được thật nhiều điều bất ngờ dễ thương!',
  },
  {
    id: 15,
    category: 'friends',
    text: 'Có những người bạn khiến mùa đông bớt dài và phố phường sáng hơn hẳn — và cậu chính là một trong số đó. Chúc cậu Noel tràn ngập tiếng cười nhé!',
  },
  {
    id: 16,
    category: 'friends',
    text: 'Noel này nhớ mặc thật ấm rồi đi dạo phố uống cacao nóng với hội mình nhé! Chúc bạn của tớ luôn vui tươi như đèn nháy và may mắn cả năm.',
  },
  {
    id: 17,
    category: 'friends',
    text: 'Chúc người bạn tuyệt vời của mình một mùa Giáng sinh không deadline, không muộn phiền, chỉ có nhạc hay, đồ ăn ngon và những kỷ niệm đáng nhớ.',
  },
  {
    id: 18,
    category: 'friends',
    text: 'Dù năm qua mỗi đứa bận một phương, nhưng cứ đến Giáng sinh là lại nhớ nhau ghê. Chúc cậu luôn rạng rỡ, mạnh khỏe và sớm hẹn nhau một buổi tâm sự thật dài!',
  },
  {
    id: 19,
    category: 'friends',
    text: 'Gửi đến tri kỷ của tớ: chúc cậu mùa Noel này chạm tay vào điều cậu hằng ấp ủ, và đừng quên tớ vẫn luôn là cổ động viên nhiệt thành nhất của cậu.',
  },
  {
    id: 20,
    category: 'friends',
    text: 'Merry Christmas bạn thân! Chúc tình bạn của chúng ta càng lâu năm càng ấm áp, năm nào cũng có lý do để cụng ly ăn mừng cùng nhau.',
  },

  // 4. NGƯỜI YÊU (7 câu)
  {
    id: 21,
    category: 'love',
    text: 'Mùa đông này anh không cần thêm áo ấm, chỉ cần được nắm chặt tay em đi qua những con phố lên đèn rực rỡ. Merry Christmas, người anh thương nhất!',
  },
  {
    id: 22,
    category: 'love',
    text: 'Nếu ông già Noel hỏi em ước món quà gì, em sẽ mỉm cười nói rằng em đã có rồi — chính là anh. Chúc anh một Giáng sinh thật ngọt ngào bên em.',
  },
  {
    id: 23,
    category: 'love',
    text: 'Giữa muôn vàn ánh đèn lung linh của đêm nay, nụ cười của em vẫn là điều sáng nhất trong mắt anh. Chúc người thương của anh mùa lễ hội thật hạnh phúc.',
  },
  {
    id: 24,
    category: 'love',
    text: 'Cảm ơn người đã biến từng ngày bình thường của tôi thành một ngày lễ nhỏ. Mong chúng ta sẽ còn cùng nhau trang trí thật nhiều cây thông Giáng sinh nữa.',
  },
  {
    id: 25,
    category: 'love',
    text: 'Ngoài trời có thể se lạnh, nhưng chỉ cần nghe giọng em là lòng anh lại ấm bừng lên. Giáng sinh an lành nhé, điều kỳ diệu dịu dàng nhất của anh.',
  },
  {
    id: 26,
    category: 'love',
    text: 'Chúc tình yêu của chúng mình luôn ngọt như kẹo gừng, sáng như ngôi sao đỉnh cây thông và bình yên như đêm Thánh vô cùng.',
  },
  {
    id: 27,
    category: 'love',
    text: 'Noel này anh chẳng gói quà trong hộp đâu, vì món quà lớn nhất là thời gian và trái tim anh — luôn sẵn sàng dành trọn cho em.',
  },

  // 5. ĐỒNG NGHIỆP (6 câu)
  {
    id: 28,
    category: 'colleagues',
    text: 'Cảm ơn bạn vì những buổi phối hợp ăn ý và cả những ly cà phê tiếp sức mỗi mùa cao điểm. Chúc bạn Giáng sinh thật thư giãn và nạp đầy năng lượng mới!',
  },
  {
    id: 29,
    category: 'colleagues',
    text: 'Chúc cả team một mùa lễ hội an lành: dự án chạy mượt mà, KPI về đích rực rỡ, và ai cũng có những ngày nghỉ trọn vẹn bên người thân.',
  },
  {
    id: 30,
    category: 'colleagues',
    text: 'Làm việc cùng những đồng nghiệp tận tâm và vui tính như bạn thật sự là một may mắn lớn. Chúc bạn Giáng sinh ấm áp và năm mới thăng hoa!',
  },
  {
    id: 31,
    category: 'colleagues',
    text: 'Tạm gác lại email và bảng tính một chút để tận hưởng tiếng nhạc Giáng sinh rộn ràng nhé! Chúc bạn mùa lễ thật nhiều niềm vui và quà xinh.',
  },
  {
    id: 32,
    category: 'colleagues',
    text: 'Cảm ơn bạn đã luôn hỗ trợ nhiệt tình suốt một năm qua. Chúc bạn cùng gia đình đón Noel ngập tràn hạnh phúc và thành công nối tiếp thành công.',
  },
  {
    id: 33,
    category: 'colleagues',
    text: 'Chúc đồng nghiệp đáng mến một mùa Giáng sinh an yên, sáng tạo tuôn trào và sớm gặt hái thật nhiều cột mốc đáng tự hào trong năm tới!',
  },

  // 6. THẦY CÔ (6 câu)
  {
    id: 34,
    category: 'teachers',
    text: 'Nhân dịp Giáng sinh, em xin kính chúc thầy cô thật nhiều sức khỏe, bình an và luôn giữ mãi ngọn lửa nhiệt huyết để dìu dắt thêm nhiều thế hệ học trò.',
  },
  {
    id: 35,
    category: 'teachers',
    text: 'Cảm ơn thầy cô vì những bài học không chỉ có trong sách vở mà còn soi sáng cả cách chúng em bước vào đời. Kính chúc thầy cô một mùa Noel ấm áp và trọn vẹn!',
  },
  {
    id: 36,
    category: 'teachers',
    text: 'Chúc thầy cô cùng gia đình đón đêm Giáng sinh an lành, hạnh phúc ngập tràn và mỗi ngày lên lớp đều là một ngày thật vui bên những nụ cười học trò.',
  },
  {
    id: 37,
    category: 'teachers',
    text: 'Dù thời gian có trôi qua, sự tận tâm và bao dung của thầy cô vẫn luôn là món quà quý giá nhất trong ký ức của em. Merry Christmas thầy cô kính mến!',
  },
  {
    id: 38,
    category: 'teachers',
    text: 'Kính chúc cô một mùa đông thật ấm áp, luôn tươi trẻ, rạng rỡ và gặt hái thật nhiều niềm vui từ những "trái ngọt" học trò mà cô đã dày công vun đắp.',
  },
  {
    id: 39,
    category: 'teachers',
    text: 'Giáng sinh về, em gửi đến thầy cô lời chúc sức khỏe dồi dào, tâm hồn thanh thản và một năm mới ngập tràn những điều tốt đẹp nhất.',
  },

  // 7. KHÁCH HÀNG & ĐỐI TÁC (6 câu)
  {
    id: 40,
    category: 'partners',
    text: 'Kính chúc Quý khách hàng và Đối tác một mùa Giáng sinh an lành, ấm áp cùng một năm mới thịnh vượng. Trân trọng cảm ơn sự tin tưởng và đồng hành quý báu của Quý vị!',
  },
  {
    id: 41,
    category: 'partners',
    text: 'Nhân mùa lễ hội cuối năm, xin gửi đến Quý đối tác lời chúc sức khỏe, thành công vượt bậc và mong mối quan hệ hợp tác giữa hai bên ngày càng bền chặt, phát triển.',
  },
  {
    id: 42,
    category: 'partners',
    text: 'Sự hài lòng và đồng hành của Quý khách là món quà Giáng sinh ý nghĩa nhất đối với chúng tôi. Chúc Quý khách đón một mùa Noel trọn vẹn niềm vui bên gia đình!',
  },
  {
    id: 43,
    category: 'partners',
    text: 'Kính chúc Quý doanh nghiệp khép lại một năm thật nhiều thành tựu, đón Giáng sinh hân hoan và mở ra chặng đường mới với những cơ hội bứt phá rực rỡ.',
  },
  {
    id: 44,
    category: 'partners',
    text: 'Gửi lời tri ân sâu sắc đến Quý khách hàng đã lựa chọn chúng tôi trong suốt năm qua. Chúc Quý vị một mùa Giáng sinh an khang, phát tài và tràn đầy cảm hứng!',
  },
  {
    id: 45,
    category: 'partners',
    text: 'Merry Christmas & Happy New Year! Kính chúc Quý đối tác cùng toàn thể đội ngũ luôn dồi dào năng lượng, vững vàng tiến bước và gặt hái nhiều thắng lợi lớn.',
  },

  // 8. HÀI HƯỚC, DÍ DỎM (7 câu)
  {
    id: 46,
    category: 'funny',
    text: 'Chúc bạn Giáng sinh tiền vào như tuyết rơi dày, tiền ra nhỏ giọt như sương mai, ăn bao nhiêu bánh quy gừng cũng không tăng cân!',
  },
  {
    id: 47,
    category: 'funny',
    text: 'Nghe đồn ông già Noel đang quá tải nên năm nay không chui ống khói được — thôi thì bạn tự thưởng trà sữa full topping rồi tính hóa đơn vào năm mới nhé!',
  },
  {
    id: 48,
    category: 'funny',
    text: 'Chúc bạn Noel này không còn cảnh "đông lạnh một mình ôm gối", sớm tìm được người chịu nắm tay đi dạo phố và chịu… trả tiền bắp rang bơ!',
  },
  {
    id: 49,
    category: 'funny',
    text: 'Merry Christmas! Chúc ví bạn dày như áo phao, tình duyên đỏ như mũ ông già Noel và sự nghiệp xanh mướt như cây thông giữa rừng!',
  },
  {
    id: 50,
    category: 'funny',
    text: 'Cảnh báo: bạn đang nhận được một gói quà vô hình chứa 100% niềm vui, 0% calo và bảo hành tiếng cười suốt 365 ngày tới. Mở ra dùng ngay kẻo nguội!',
  },
  {
    id: 51,
    category: 'funny',
    text: 'Giáng sinh này chúc bạn ngủ không bị muỗi chích, ra đường không gặp kẹt xe, chụp ảnh góc nào cũng thần thái như minh tinh dưới ánh đèn Noel!',
  },
  {
    id: 52,
    category: 'funny',
    text: 'Nếu tối nay thấy người mặc đồ đỏ trèo qua cửa sổ đòi nhét bạn vào túi quà thì đừng hoảng — là tôi ước ông già Noel mang bạn đến chơi cùng đấy!',
  },

  // 9. NGẮN GỌN, DỄ THƯƠNG (7 câu)
  {
    id: 53,
    category: 'cute',
    text: 'Chúc bạn một mùa Noel ngọt như kẹo, ấm như len và lung linh như ánh đèn đêm nay!',
  },
  {
    id: 54,
    category: 'cute',
    text: 'Merry Christmas! Gửi bạn một túi đầy nắng ấm, một ít bụi sao và thật nhiều nụ cười xinh.',
  },
  {
    id: 55,
    category: 'cute',
    text: 'Đêm nay nhớ ước một điều thật dễ thương nhé — vì phép màu Giáng sinh đang lắng nghe đấy!',
  },
  {
    id: 56,
    category: 'cute',
    text: 'Chúc bạn nhận được thật nhiều quà xinh, ôm thật chặt và cười thật tươi suốt mùa lễ hội!',
  },
  {
    id: 57,
    category: 'cute',
    text: 'Tuyết có thể lạnh nhưng lời chúc này thì ấm lắm: chúc bạn luôn bình yên và hạnh phúc mỗi ngày.',
  },
  {
    id: 58,
    category: 'cute',
    text: 'Ting ting! Tiếng chuông Noel báo rằng bạn rất xứng đáng với mọi điều dịu dàng nhất trên đời.',
  },
  {
    id: 59,
    category: 'cute',
    text: 'Chúc bạn Noel thật "chill", tim thật ấm và mọi điều bé nhỏ đáng yêu đều tự tìm đến bên bạn!',
  },

  // 10. Ý NGHĨA, SÂU SẮC & TRUYỀN CẢM HỨNG (6 câu)
  {
    id: 60,
    category: 'inspiring',
    text: 'Giáng sinh nhắc chúng ta rằng ngay cả trong đêm đông dài nhất, chỉ cần một đốm sáng nhỏ cũng đủ thắp lên hy vọng. Chúc bạn luôn giữ được ánh sáng rực rỡ ấy trong tim mình.',
  },
  {
    id: 61,
    category: 'inspiring',
    text: 'Hãy nhìn lại năm qua bằng lòng biết ơn: bạn đã vượt qua nhiều điều hơn bạn từng nghĩ. Chúc bạn đón Giáng sinh thật nhẹ lòng và tự tin bước vào chương mới rực rỡ hơn.',
  },
  {
    id: 62,
    category: 'inspiring',
    text: 'Như ngôi sao trên đỉnh cây thông, bạn không cần phải giống ai để tỏa sáng — chỉ cần đứng vững ở vị trí của mình và sống thật tử tế. Chúc bạn một mùa Giáng sinh đầy cảm hứng!',
  },
  {
    id: 63,
    category: 'inspiring',
    text: 'Món quà đẹp nhất bạn có thể trao đi trong mùa lễ này là sự hiện diện chân thành và lời động viên ấm áp. Chúc mọi yêu thương bạn gửi đi đều quay trở lại gấp bội phần.',
  },
  {
    id: 64,
    category: 'inspiring',
    text: 'Mỗi bông tuyết đều mang một hình dáng độc nhất, giống như hành trình riêng của bạn vậy. Chúc bạn can đảm theo đuổi ước mơ và luôn tìm thấy bình yên trên từng bước đi.',
  },
  {
    id: 65,
    category: 'inspiring',
    text: 'Khép lại những điều chưa trọn vẹn của năm cũ và mở lòng đón nhận phép màu mới. Chúc bạn một Giáng sinh an yên, trí sáng, tâm vững và tương lai rạng ngời phía trước!',
  },
]
