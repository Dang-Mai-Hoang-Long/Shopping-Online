import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext.jsx";
import { useCart } from "../contexts/CartContext.jsx";
import { useSiteSettings } from "../contexts/SiteSettingsContext.jsx";

const DEFAULT_LAYOUT_CONTENT = {
  header: {
    badgeText: "Launcher",
    brandTitle: "Cửa hàng trực tuyến"
  },
  footer: {
    brandName: "Launcher Shop",
    description: "Nền tảng bán hàng React + MongoDB tối ưu cho tốc độ xử lý đơn.",
    hotline: "1900 8088",
    copyrightText: "Launcher."
  }
};

const Layout = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { cart } = useCart();
  const { previewSettings } = useSiteSettings();
  const [cartPulse, setCartPulse] = useState(false);
  const [cartShake, setCartShake] = useState(false);
  const [isHeaderCompact, setIsHeaderCompact] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const prevTotalRef = useRef(Number(cart.totalItems || 0));

  const layoutConfig = previewSettings?.layout || {};
  const headerContent = {
    ...DEFAULT_LAYOUT_CONTENT.header,
    ...(layoutConfig.header || {})
  };
  const footerContent = {
    ...DEFAULT_LAYOUT_CONTENT.footer,
    ...(layoutConfig.footer || {})
  };

  useEffect(() => {
    const currentTotal = Number(cart.totalItems || 0);

    if (currentTotal > prevTotalRef.current) {
      setCartPulse(true);
      const timer = setTimeout(() => setCartPulse(false), 460);
      prevTotalRef.current = currentTotal;
      return () => clearTimeout(timer);
    }

    prevTotalRef.current = currentTotal;
    return undefined;
  }, [cart.totalItems]);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onScroll = () => {
      setIsHeaderCompact(window.scrollY > 24);
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    let shakeTimer;

    const triggerCartShake = () => {
      setCartShake(true);
      clearTimeout(shakeTimer);
      shakeTimer = setTimeout(() => setCartShake(false), 620);
    };

    const onFlyToCart = (event) => {
      const detail = event.detail || {};
      const startRect = detail.startRect;
      const imageUrl = detail.imageUrl;
      const target = document.getElementById("header-cart-count");

      if (!target || !startRect || !imageUrl) {
        triggerCartShake();
        return;
      }

      const targetRect = target.getBoundingClientRect();
      const flyItem = document.createElement("img");
      flyItem.className = "cart-fly-item";
      flyItem.src = imageUrl;
      flyItem.alt = "";

      const startSize = Math.max(44, Math.min(72, Number(startRect.width) || 56));

      flyItem.style.width = `${startSize}px`;
      flyItem.style.height = `${startSize}px`;
      flyItem.style.left = `${startRect.left + window.scrollX}px`;
      flyItem.style.top = `${startRect.top + window.scrollY}px`;

      document.body.appendChild(flyItem);

      requestAnimationFrame(() => {
        flyItem.style.left = `${targetRect.left + window.scrollX + targetRect.width / 2 - 14}px`;
        flyItem.style.top = `${targetRect.top + window.scrollY + targetRect.height / 2 - 14}px`;
        flyItem.style.transform = "scale(0.24) rotate(12deg)";
        flyItem.style.opacity = "0.14";
      });

      const cleanTimer = setTimeout(() => {
        flyItem.remove();
      }, 640);

      triggerCartShake();

      flyItem.addEventListener(
        "transitionend",
        () => {
          clearTimeout(cleanTimer);
          flyItem.remove();
        },
        { once: true }
      );
    };

    window.addEventListener("launcher:cart-fly", onFlyToCart);
    return () => {
      clearTimeout(shakeTimer);
      window.removeEventListener("launcher:cart-fly", onFlyToCart);
    };
  }, []);

  const onBrandKeyDown = (event) => {
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      navigate("/");
    }
  };

  const closeMobileMenu = () => {
    setMobileMenuOpen(false);
  };

  const onLogout = () => {
    logout();
    closeMobileMenu();
    navigate("/");
  };

  return (
    <div className="app-shell">
      <div className="background-decor" aria-hidden="true" />
      <a className="skip-link" href="#main-content">
        Bo qua den noi dung chinh
      </a>
      <header className={`site-header ${isHeaderCompact ? "header-compact" : ""}`.trim()}>
        <Link
          className="brand-block"
          to="/"
          onClick={closeMobileMenu}
          onKeyDown={onBrandKeyDown}
          aria-label={`Ve trang chu ${String(headerContent.badgeText || "Launcher")}`}
        >
          <span className="brand-pill">{headerContent.badgeText || "Launcher"}</span>
          <h1>{headerContent.brandTitle || "Cửa hàng trực tuyến"}</h1>
        </Link>

        <button
          type="button"
          className="mobile-nav-toggle ghost-btn"
          onClick={() => setMobileMenuOpen((current) => !current)}
          aria-expanded={mobileMenuOpen}
          aria-controls="primary-site-nav"
          aria-label={mobileMenuOpen ? "Dong menu dieu huong" : "Mo menu dieu huong"}
        >
          Menu
        </button>

        <nav
          id="primary-site-nav"
          className={`site-nav ${mobileMenuOpen ? "open" : ""}`}
          aria-label="Dieu huong chinh"
        >
          <NavLink to="/" onClick={closeMobileMenu}>
            Cửa hàng
          </NavLink>
          <NavLink
            to="/cart"
            className={({ isActive }) => `cart-nav-link ${isActive ? "active" : ""}`.trim()}
            onClick={closeMobileMenu}
          >
            <span className={cartShake ? "cart-label-shake" : ""}>Giỏ hàng</span>
            <span id="header-cart-count" className={`cart-count ${cartPulse ? "cart-count-bump" : ""}`} aria-live="polite">
              {cart.totalItems || 0}
            </span>
          </NavLink>
          <NavLink to="/checkout" onClick={closeMobileMenu}>
            Thanh toán
          </NavLink>
          {user ? (
            <NavLink to="/orders" onClick={closeMobileMenu}>
              Đơn của tôi
            </NavLink>
          ) : null}
          {user?.role === "admin" ? (
            <NavLink to="/admin/orders" onClick={closeMobileMenu}>
              Admin
            </NavLink>
          ) : null}
        </nav>

        <div className={`auth-actions ${mobileMenuOpen ? "open" : ""}`}>
          {user ? (
            <>
              <span className="welcome-text">Xin chào, {user.name}</span>
              <button type="button" onClick={onLogout} className="ghost-btn">
                Đăng xuất
              </button>
            </>
          ) : (
            <>
              <NavLink to="/login" className="ghost-btn link-btn" onClick={closeMobileMenu}>
                Đăng nhập
              </NavLink>
              <NavLink to="/register" className="solid-btn link-btn" onClick={closeMobileMenu}>
                Đăng ký
              </NavLink>
            </>
          )}
        </div>
      </header>

      <main id="main-content" className="main-content" tabIndex={-1}>
        <Outlet />
      </main>

      <footer className="site-footer site-footer-rich">
        <div className="footer-branding">
          <strong>{footerContent.brandName || "Launcher Shop"}</strong>
          <p>{footerContent.description || "Nền tảng bán hàng React + MongoDB tối ưu cho tốc độ xử lý đơn."}</p>
        </div>

        <div className="footer-links">
          <Link to="/" onClick={closeMobileMenu}>Cửa hàng</Link>
          <Link to="/cart" onClick={closeMobileMenu}>Giỏ hàng</Link>
          <Link to="/checkout" onClick={closeMobileMenu}>Thanh toán</Link>
          {user ? <Link to="/orders" onClick={closeMobileMenu}>Đơn của tôi</Link> : null}
        </div>

        <div className="footer-meta">
          <p>Hotline hỗ trợ: {footerContent.hotline || "1900 8088"}</p>
          <p>© {new Date().getFullYear()} {footerContent.copyrightText || "Launcher."}</p>
        </div>
      </footer>
    </div>
  );
};

export default Layout;
