# 🎄 Merry Christmas — Magical Winter Wonderland

Website chúc mừng Giáng sinh tương tác mang phong cách **Magical Christmas – Modern Premium**, xây dựng bằng **React + Vite + TypeScript + Tailwind CSS v4 + Motion + Canvas 2D + Web Audio API**.

## ✨ Tính năng nổi bật

1. **Màn hình chào mừng (Intro Screen)**: Bầu trời đêm Christmas Wonderland, tuyết rơi đa tầng, dải ánh sáng phát quang chuyển động, hiệu ứng chữ *MERRY CHRISTMAS* và ánh sáng vàng lan tỏa khi nhấn **"Bắt đầu hành trình Giáng sinh"**.
2. **Cây Thông Noel Hạt Ánh Sáng 3D (`ParticleChristmasTree.tsx`)**:
   - Hình thành từ **hàng nghìn hạt sáng 3D** đa sắc (xanh ngọc, xanh lá, trắng bạc, vàng kim, hồng pastel, xanh dương, đỏ Noel) xoay quanh theo nhiều quỹ đạo, tốc độ và tầng tán rõ nét.
   - Hạt sáng bay từ bên ngoài vào hội tụ, 3 dải ruy băng xoắn ốc từ chân lên đỉnh, 3 vòng ánh sáng xoay quanh thân, hạt bụi sao bay ra tan biến, bướm hạt phát sáng bay lượn và ngôi sao đỉnh cây tỏa hào quang rực rỡ.
   - Tương tác: rê chuột xoáy hạt, chạm thân cây phát sóng sáng, chạm ngôi sao đỉnh bùng sáng toàn cây & bắn pháo hoa, đồng bộ nhấp nháy theo nhịp nhạc.
3. **Không gian Wonderland & Hiệu ứng phong phú**:
   - Dải sóng ánh sáng như dòng nước phát quang, gợn sóng khi di chuột/chạm màn hình, vệt bụi sao con trỏ, sao băng, bông tuyết pha lê, bong bóng ánh sáng, pháo hoa vật lý nhiều kiểu nổ và dây đèn nhấp nháy theo nhịp.
4. **Hệ thống âm nhạc Giáng sinh vui tươi, nhộn nhịp (Web Audio API)**:
   - 4 bản phối lễ hội sôi động (*Jingle Bells Festive Pop, We Wish You a Merry Christmas, Deck the Halls, Joy to the World*) với piano sáng, glockenspiel, chuông leng keng, guitar đệm nhịp, bass nảy và trống lễ hội — có trình chuyển bài, equalizer đồng bộ nhịp, fade-in/out và âm thanh tương tác riêng.
5. **Kho 65 lời chúc Giáng sinh (10 chủ đề)**:
   - *Gia đình, Bố mẹ, Bạn bè, Người yêu, Đồng nghiệp, Thầy cô, Khách hàng & Đối tác, Hài hước dí dỏm, Ngắn gọn dễ thương, Ý nghĩa & Truyền cảm hứng* + lời chúc trung tâm nổi bật.
   - Cá nhân hóa theo tên người nhận, tạo lời chúc ngẫu nhiên, trang trí riêng từng nhóm, sao chép, chia sẻ hoặc đưa thẳng vào Thiệp Mời 3D.
6. **Thiệp Mời Giáng Sinh 3D Cao Cấp (`InvitationCard3D.tsx` & `invitationCanvas.ts`)**:
   - 5 phong cách sang trọng (*Đỏ Rượu Vang, Xanh Đêm Bạc, Ngọc Lục Bảo, Trắng Ngọc Trai, Tím Kỳ Diệu*), hiệu ứng mở thiệp 3D vật lý, quét ánh sáng lụa, nội dung hiện theo từng lớp (*Christmas Invitation*, người nhận, thời gian, địa điểm, lời chúc, người gửi, xác nhận tham dự) và xuất ảnh PNG sắc nét `1200 × 1600 px`.
7. **8 Hộp quà bí mật**: Hiệu ứng rung, phát sáng, mở quà kèm **particle explosion** đa sắc và 12 thông điệp không trùng lặp; cùng Đếm ngược Giáng sinh & responsive đồng bộ laptop/điện thoại.

---

## 📁 Cấu trúc thư mục

```text
├── public/
│   └── favicon.svg
├── src/
│   ├── components/
│   │   ├── effects/
│   │   │   ├── AmbientCanvas.tsx    # Tuyết đa tầng + bokeh + hạt sáng (Canvas)
│   │   │   ├── FireworksCanvas.tsx  # Pháo hoa vật lý (Canvas)
│   │   │   ├── Landscape.tsx        # Phong cảnh núi tuyết & nhà gỗ (SVG)
│   │   │   ├── SkyBackground.tsx    # Bầu trời đêm/hoàng hôn, sao, trăng, cực quang
│   │   │   └── StringLights.tsx     # Dây đèn Giáng sinh tương tác
│   │   ├── sections/
│   │   │   ├── HeroSection.tsx
│   │   │   ├── ChristmasScene.tsx
│   │   │   ├── WishesSection.tsx
│   │   │   ├── GiftSection.tsx
│   │   │   ├── CardBuilderSection.tsx
│   │   │   ├── CountdownSection.tsx
│   │   │   └── FooterSection.tsx
│   │   ├── ui/
│   │   │   ├── Controls.tsx
│   │   │   ├── Modal.tsx
│   │   │   └── SectionHeading.tsx
│   │   ├── ChristmasTree.tsx
│   │   ├── FloatingActions.tsx
│   │   ├── GiftBox.tsx
│   │   ├── HeaderBar.tsx
│   │   ├── IntroScreen.tsx
│   │   ├── SendWishModal.tsx
│   │   └── SettingsModal.tsx
│   ├── context/
│   │   ├── SettingsContext.tsx      # Thiết lập hiệu ứng, âm thanh, tối ưu hiệu suất
│   │   └── ToastContext.tsx
│   ├── data/
│   │   ├── gifts.ts
│   │   └── wishes.ts
│   ├── hooks/
│   │   └── useLocalStorage.ts
│   ├── lib/
│   │   ├── audio.ts                 # Bộ tổng hợp Web Audio API
│   │   ├── cardCanvas.ts            # Vẽ & xuất thiệp PNG độ phân giải cao
│   │   ├── clipboard.ts
│   │   ├── events.ts
│   │   ├── music.ts
│   │   ├── personalLink.ts
│   │   ├── share.ts
│   │   └── storage.ts
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## 🚀 Cài đặt & chạy trong VS Code

Yêu cầu: **Node.js 18+** (khuyến nghị Node 20/22).

```bash
# 1. Cài đặt thư viện
npm install

# 2. Chạy môi trường phát triển (mặc định http://localhost:5173)
npm run dev

# 3. Kiểm tra kiểu TypeScript
npm run typecheck

# 4. Build bản production ra thư mục dist/
npm run build

# 5. Xem thử bản build production tại máy
npm run preview
```

---

## 🌐 Hướng dẫn Deploy

Dự án không cần backend và đã cấu hình `base: './'` trong `vite.config.ts`, giúp chạy mượt trên mọi nền tảng tĩnh:

### 1. Deploy lên Vercel
- Đẩy mã nguồn lên GitHub/GitLab/Bitbucket, sau đó vào [vercel.com](https://vercel.com) → **Add New Project** → chọn repository.
- Framework Preset: **Vite** | Build Command: `npm run build` | Output Directory: `dist`.
- Hoặc chạy trực tiếp từ terminal:
  ```bash
  npx vercel --prod
  ```

### 2. Deploy lên Netlify
- Vào [app.netlify.com](https://app.netlify.com) → **Add new site** → **Import an existing project**.
- Build Command: `npm run build` | Publish Directory: `dist`.
- Hoặc kéo thả thư mục `dist/` sau khi chạy `npm run build` vào Netlify Drop.

### 3. Deploy lên GitHub Pages
- Chạy `npm run build`, sau đó đẩy nội dung thư mục `dist/` lên nhánh `gh-pages` hoặc dùng GitHub Actions (`actions/upload-pages-artifact` với path `./dist` và `actions/deploy-pages`).
- Trong mục **Settings → Pages** của repository, chọn nguồn tương ứng để công khai website.
