import { Link } from "react-router-dom";

const NotFoundPage = () => {
  return (
    <section className="page-card center">
      <h2>404</h2>
      <p>Trang bạn tìm không tồn tại.</p>
      <Link to="/" className="solid-btn link-btn">
        Quay lại trang chủ
      </Link>
    </section>
  );
};

export default NotFoundPage;
