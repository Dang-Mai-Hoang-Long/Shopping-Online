import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import api from "../api/client.js";
import { useAuth } from "./AuthContext.jsx";

const WishlistContext = createContext(null);

const normalizeWishlistItems = (payload) => {
  const rawItems = Array.isArray(payload?.items) ? payload.items : [];

  return rawItems
    .map((item) => item?.product || item)
    .filter((product) => product && product._id);
};

export const WishlistProvider = ({ children }) => {
  const { token } = useAuth();

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);

  const refreshWishlist = useCallback(async () => {
    if (!token) {
      setItems([]);
      return;
    }

    setLoading(true);
    try {
      const { data } = await api.get("/wishlist");
      setItems(normalizeWishlistItems(data?.data));
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    refreshWishlist();
  }, [refreshWishlist]);

  const addToWishlist = useCallback(
    async (productId) => {
      if (!token) {
        const error = new Error("AUTH_REQUIRED");
        error.code = "AUTH_REQUIRED";
        throw error;
      }

      const { data } = await api.post("/wishlist", { productId });
      setItems(normalizeWishlistItems(data?.data));
      return true;
    },
    [token]
  );

  const removeFromWishlist = useCallback(
    async (productId) => {
      if (!token) {
        return false;
      }

      const { data } = await api.delete(`/wishlist/${productId}`);
      setItems(normalizeWishlistItems(data?.data));
      return true;
    },
    [token]
  );

  const wishlistIds = useMemo(() => new Set(items.map((item) => String(item._id))), [items]);

  const isInWishlist = useCallback(
    (productId) => wishlistIds.has(String(productId || "")),
    [wishlistIds]
  );

  const toggleWishlist = useCallback(
    async (productId) => {
      if (isInWishlist(productId)) {
        await removeFromWishlist(productId);
        return false;
      }

      await addToWishlist(productId);
      return true;
    },
    [isInWishlist, removeFromWishlist, addToWishlist]
  );

  const value = useMemo(
    () => ({
      items,
      loading,
      count: items.length,
      refreshWishlist,
      addToWishlist,
      removeFromWishlist,
      toggleWishlist,
      isInWishlist
    }),
    [items, loading, refreshWishlist, addToWishlist, removeFromWishlist, toggleWishlist, isInWishlist]
  );

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
};

export const useWishlist = () => {
  const context = useContext(WishlistContext);

  if (!context) {
    throw new Error("useWishlist must be used inside WishlistProvider");
  }

  return context;
};
