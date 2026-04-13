import dotenv from "dotenv";
import { fileURLToPath } from "url";
import path from "path";
import connectDB from "../config/db.js";
import Product from "../models/Product.js";

dotenv.config();

const samples = [
  {
    name: "Tai nghe Bluetooth chống ồn LX7",
    description:
      "Tai nghe không dây pin 30 giờ, chống ồn chủ động, âm bass chắc, phù hợp học tập và làm việc.",
    price: 1290000,
    category: "Âm thanh",
    imageUrl:
      "https://images.unsplash.com/photo-1583394838336-acd977736f90?auto=format&fit=crop&w=900&q=80",
    stock: 35,
    rating: 4.7,
    reviewsCount: 112,
    soldCount: 420,
    isActive: true,
  },
  {
    name: "Chuột gaming RGB Falcon M8",
    description:
      "Chuột có dây 7200 DPI, switch bền 20 triệu lần nhấn, thiết kế công thái học cho game thủ.",
    price: 490000,
    category: "Phụ kiện máy tính",
    imageUrl:
      "https://images.unsplash.com/photo-1615663245857-ac93bb7c39e7?auto=format&fit=crop&w=900&q=80",
    stock: 60,
    rating: 4.5,
    reviewsCount: 74,
    soldCount: 260,
    isActive: true,
  },
  {
    name: "Bàn phím cơ RK84 hot-swap",
    description:
      "Bàn phím cơ 84 phím, kết nối 3 chế độ, LED nhiều hiệu ứng, phù hợp cả chơi game và gõ văn bản.",
    price: 1590000,
    category: "Phụ kiện máy tính",
    imageUrl:
      "https://images.unsplash.com/photo-1618384887929-16ec33fab9ef?auto=format&fit=crop&w=900&q=80",
    stock: 28,
    rating: 4.8,
    reviewsCount: 95,
    soldCount: 350,
    isActive: true,
  },
  {
    name: "Áo thun cotton unisex Basic Fit",
    description:
      "Áo thun 100% cotton thoáng mát, co giãn nhẹ, form rộng trẻ trung, dễ phối đồ.",
    price: 189000,
    category: "Thời trang",
    imageUrl:
      "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=900&q=80",
    stock: 120,
    rating: 4.4,
    reviewsCount: 180,
    soldCount: 960,
    isActive: true,
  },
  {
    name: "Giày sneaker Urban Street 2026",
    description:
      "Đế êm, trọng lượng nhẹ, thiết kế năng động. Phù hợp đi học, đi làm và dạo phố.",
    price: 890000,
    category: "Thời trang",
    imageUrl:
      "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=80",
    stock: 44,
    rating: 4.6,
    reviewsCount: 134,
    soldCount: 540,
    isActive: true,
  },
  {
    name: "Bình giữ nhiệt inox 500ml",
    description:
      "Giữ nóng 8 giờ, giữ lạnh 12 giờ, nắp chống rò rỉ, phù hợp mang theo hằng ngày.",
    price: 249000,
    category: "Đời sống",
    imageUrl:
      "https://images.unsplash.com/photo-1602143407151-7111542de6e8?auto=format&fit=crop&w=900&q=80",
    stock: 80,
    rating: 4.3,
    reviewsCount: 66,
    soldCount: 310,
    isActive: true,
  },
  {
    name: "Sạc nhanh GaN 65W 2 cổng",
    description:
      "Sạc nhanh PD 65W, gọn nhẹ, tương thích laptop, điện thoại và máy tính bảng.",
    price: 690000,
    category: "Điện tử",
    imageUrl:
      "https://images.unsplash.com/photo-1583863788434-e58a36330cf0?auto=format&fit=crop&w=900&q=80",
    stock: 52,
    rating: 4.7,
    reviewsCount: 121,
    soldCount: 480,
    isActive: true,
  },
  {
    name: "Đèn bàn LED chống cận",
    description:
      "Ánh sáng dịu mắt, 3 chế độ màu, cảm ứng chạm, phù hợp học tập và làm việc ban đêm.",
    price: 359000,
    category: "Gia dụng",
    imageUrl:
      "https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=900&q=80",
    stock: 40,
    rating: 4.5,
    reviewsCount: 87,
    soldCount: 295,
    isActive: true,
  },
];

export const seedProducts = async ({ skipConnect = false } = {}) => {
  if (!skipConnect) {
    await connectDB();
  }

  let inserted = 0;
  let updated = 0;

  for (const item of samples) {
    const found = await Product.findOne({ name: item.name });

    if (!found) {
      await Product.create(item);
      inserted += 1;
    } else {
      found.description = item.description;
      found.price = item.price;
      found.category = item.category;
      found.imageUrl = item.imageUrl;
      found.stock = item.stock;
      found.rating = item.rating;
      found.reviewsCount = item.reviewsCount;
      found.soldCount = item.soldCount;
      found.isActive = true;
      await found.save();
      updated += 1;
    }
  }

  console.log(
    `Hoàn tất seed sản phẩm. Thêm mới: ${inserted}, cập nhật: ${updated}.`,
  );
  return { inserted, updated };
};

const runSeedProductsCli = async () => {
  try {
    await seedProducts();
    process.exit(0);
  } catch (error) {
    console.error("Seed sản phẩm thất bại:", error);
    process.exit(1);
  }
};

const isDirectRun =
  process.argv[1] &&
  fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);

if (isDirectRun) {
  runSeedProductsCli();
}

export default seedProducts;
