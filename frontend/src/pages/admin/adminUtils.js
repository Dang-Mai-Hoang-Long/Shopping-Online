export const createProductForm = (defaultCategory = "") => ({
  name: "",
  description: "",
  price: 0,
  discountPercent: 0,
  category: defaultCategory,
  imageUrl: "",
  stock: 0,
  rating: 0,
  reviewsCount: 0,
  isActive: true
});

export const createCategoryForm = () => ({
  name: "",
  description: "",
  isActive: true
});

export const createUserForm = () => ({
  name: "",
  username: "",
  email: "",
  phone: "",
  role: "customer",
  isLocked: false,
  newPassword: ""
});

export const formatVnd = (value) =>
  new Intl.NumberFormat("vi-VN").format(Number(value || 0));

export const STATUS_COLORS = ["#10b981", "#f59e0b", "#ef4444"];
