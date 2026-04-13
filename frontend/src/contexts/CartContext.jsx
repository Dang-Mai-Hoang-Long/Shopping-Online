import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import api from "../api/client.js";
import { useAuth } from "./AuthContext.jsx";

const CartContext = createContext(null);

const emptyCart = {
  items: [],
  totalItems: 0,
  subtotal: 0
};

const normalizeCart = (cart) => {
  if (!cart) return emptyCart;

  return {
    items: Array.isArray(cart.items) ? cart.items : [],
    totalItems: Number(cart.totalItems || 0),
    subtotal: Number(cart.subtotal || 0)
  };
};

export const CartProvider = ({ children }) => {
  const { token } = useAuth();
  const [cart, setCart] = useState(emptyCart);
  const [loading, setLoading] = useState(false);

  const refreshCart = useCallback(async () => {
    if (!token) {
      setCart(emptyCart);
      return;
    }

    setLoading(true);
    try {
      const { data } = await api.get("/cart");
      setCart(normalizeCart(data.cart));
    } catch {
      setCart(emptyCart);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    refreshCart();
  }, [refreshCart]);

  const addToCart = async (productId, quantity = 1) => {
    if (!token) {
      throw new Error("Vui lòng đăng nhập để thêm vào giỏ hàng");
    }

    const { data } = await api.post("/cart/items", { productId, quantity });
    setCart(normalizeCart(data.cart));
  };

  const updateItemQuantity = async (productId, quantity) => {
    const { data } = await api.patch(`/cart/items/${productId}`, { quantity });
    setCart(normalizeCart(data.cart));
  };

  const removeItem = async (productId) => {
    const { data } = await api.delete(`/cart/items/${productId}`);
    setCart(normalizeCart(data.cart));
  };

  const clearCart = async () => {
    const { data } = await api.delete("/cart/clear");
    setCart(normalizeCart(data.cart));
  };

  const value = useMemo(
    () => ({
      cart,
      loading,
      refreshCart,
      addToCart,
      updateItemQuantity,
      removeItem,
      clearCart
    }),
    [cart, loading, refreshCart]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
};

export const useCart = () => {
  const context = useContext(CartContext);

  if (!context) {
    throw new Error("useCart must be used inside CartProvider");
  }

  return context;
};
