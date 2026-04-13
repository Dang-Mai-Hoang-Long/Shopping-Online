import { useEffect, useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import api from "../../api/client.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import { formatVnd, STATUS_COLORS } from "./adminUtils.js";

const GROWTH_MODE_LABEL = {
  day: "ngày",
  month: "tháng",
  year: "năm"
};

const AdminReportsModulePage = () => {
  const { error: notifyError } = useToast();

  const [reports, setReports] = useState(null);
  const [loadingReports, setLoadingReports] = useState(true);
  const [filtersOpen, setFiltersOpen] = useState(true);
  const [reportFilters, setReportFilters] = useState({
    period: "30d",
    bucket: "auto",
    metric: "revenue",
    growthMode: "month"
  });

  const loadReports = async () => {
    setLoadingReports(true);
    try {
      const { data } = await api.get("/admin/reports/overview", {
        params: {
          period: reportFilters.period,
          bucket: reportFilters.bucket
        }
      });
      setReports(data);
    } catch (err) {
      notifyError(err.response?.data?.message || "Không thể tải báo cáo");
    } finally {
      setLoadingReports(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, [reportFilters.period, reportFilters.bucket]);

  const summary = reports?.summary || {};
  const trendData = reports?.trend || [];
  const monthlyComparison = reports?.monthlyComparison || [];
  const growthSeries = reports?.growthSeries?.[reportFilters.growthMode] || [];
  const growthRates = reports?.growthRates?.[reportFilters.growthMode] || {};
  const metricKey = reportFilters.metric === "orders" ? "orders" : "revenue";
  const metricName = reportFilters.metric === "orders" ? "Số đơn" : "Doanh thu";

  const statusPieData = useMemo(
    () => [
      { name: "Hoàn thành", value: Number(summary.completedOrders || 0) },
      { name: "Đang xử lý", value: Number(summary.pendingOrders || 0) },
      { name: "Đã hủy", value: Number(summary.cancelledOrders || 0) }
    ],
    [summary.completedOrders, summary.pendingOrders, summary.cancelledOrders]
  );

  return (
    <section className="admin-module-grid admin-reports-layout">
      <section className="page-stack admin-list-panel">
        {loadingReports ? (
          <section className="page-card">
            <div className="skeleton-stack" aria-hidden="true">
              <div className="skeleton-line" />
              <div className="skeleton-line" />
              <div className="skeleton-line" />
              <div className="skeleton-chart" />
            </div>
          </section>
        ) : null}

        {!loadingReports && reports ? (
          <>
            <section className="metric-grid">
              <article className="metric-card">
                <h4>Tổng doanh thu toàn kỳ</h4>
                <p>{formatVnd(summary.totalRevenue)} VND</p>
              </article>
              <article className="metric-card">
                <h4>Doanh thu kỳ đã chọn</h4>
                <p>{formatVnd(summary.periodRevenue)} VND</p>
              </article>
              <article className="metric-card">
                <h4>Số đơn kỳ đã chọn</h4>
                <p>{summary.periodOrders || 0}</p>
              </article>
              <article className="metric-card">
                <h4>Sản phẩm đang bán</h4>
                <p>{summary.activeProducts || 0}</p>
              </article>
              <article className="metric-card">
                <h4>Sản phẩm sắp hết</h4>
                <p>{summary.lowStockProducts || 0}</p>
              </article>
              <article className="metric-card">
                <h4>Tổng đơn đã hoàn thành</h4>
                <p>{summary.completedOrders || 0}</p>
              </article>
            </section>

            <section className="report-grid">
              <article className="page-card report-chart-card full-width">
                <h3>Xu hướng {metricName.toLowerCase()}</h3>
                <div className="chart-wrap">
                  <ResponsiveContainer width="100%" height={290}>
                    <AreaChart data={trendData}>
                      <defs>
                        <linearGradient id="trendGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#ef5b2a" stopOpacity={0.42} />
                          <stop offset="95%" stopColor="#ef5b2a" stopOpacity={0.04} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#ecd9c6" />
                      <XAxis dataKey="label" stroke="#5f6675" />
                      <YAxis
                        stroke="#5f6675"
                        tickFormatter={(value) =>
                          metricKey === "revenue" ? `${Math.round(Number(value || 0) / 1000)}k` : value
                        }
                      />
                      <Tooltip
                        formatter={(value) =>
                          metricKey === "revenue"
                            ? [`${formatVnd(value)} VND`, "Doanh thu"]
                            : [`${value} đơn`, "Số đơn"]
                        }
                      />
                      <Legend />
                      <Area
                        type="monotone"
                        dataKey={metricKey}
                        name={metricName}
                        stroke="#ef5b2a"
                        fill="url(#trendGradient)"
                        strokeWidth={2}
                        activeDot={{ r: 5 }}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </article>

              <article className="page-card report-chart-card full-width">
                <h3>So sánh doanh thu theo tháng (12 tháng gần nhất)</h3>
                <div className="chart-wrap">
                  <ResponsiveContainer width="100%" height={290}>
                    <BarChart data={monthlyComparison}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#ecd9c6" />
                      <XAxis dataKey="label" stroke="#5f6675" />
                      <YAxis stroke="#5f6675" tickFormatter={(value) => `${Math.round(Number(value || 0) / 1000)}k`} />
                      <Tooltip formatter={(value) => `${formatVnd(value)} VND`} />
                      <Legend />
                      <Bar dataKey="revenue" name="Doanh thu tháng này" fill="#1d4ed8" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="previousRevenue" name="Doanh thu tháng trước" fill="#ef5b2a" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </article>

              <article className="page-card report-chart-card full-width">
                <h3>Tỷ lệ phát triển theo {GROWTH_MODE_LABEL[reportFilters.growthMode]}</h3>
                <div className="growth-metrics-grid">
                  <div>
                    <p className="muted-text">Doanh thu hiện tại</p>
                    <strong>{formatVnd(growthRates.currentRevenue)} VND</strong>
                  </div>
                  <div>
                    <p className="muted-text">Doanh thu kỳ trước</p>
                    <strong>{formatVnd(growthRates.previousRevenue)} VND</strong>
                  </div>
                  <div>
                    <p className="muted-text">Tăng trưởng doanh thu</p>
                    <strong>{Number(growthRates.revenueGrowthPercent || 0).toFixed(2)}%</strong>
                  </div>
                  <div>
                    <p className="muted-text">Tăng trưởng số đơn</p>
                    <strong>{Number(growthRates.orderGrowthPercent || 0).toFixed(2)}%</strong>
                  </div>
                </div>

                <div className="chart-wrap">
                  <ResponsiveContainer width="100%" height={290}>
                    <LineChart data={growthSeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#ecd9c6" />
                      <XAxis dataKey="label" stroke="#5f6675" />
                      <YAxis yAxisId="left" stroke="#5f6675" tickFormatter={(value) => `${Math.round(Number(value || 0) / 1000)}k`} />
                      <YAxis yAxisId="right" orientation="right" stroke="#5f6675" />
                      <Tooltip
                        formatter={(value, name) => {
                          if (name === "Doanh thu") {
                            return [`${formatVnd(value)} VND`, name];
                          }
                          return [`${value} đơn`, name];
                        }}
                      />
                      <Legend />
                      <Line yAxisId="left" type="monotone" dataKey="revenue" name="Doanh thu" stroke="#1d4ed8" strokeWidth={2} />
                      <Line yAxisId="right" type="monotone" dataKey="orders" name="Số đơn" stroke="#ef5b2a" strokeWidth={2} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </article>

              <article className="page-card report-chart-card">
                <h3>Tỷ trọng trạng thái đơn</h3>
                <div className="chart-wrap">
                  <ResponsiveContainer width="100%" height={280}>
                    <PieChart>
                      <Pie data={statusPieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90} label>
                        {statusPieData.map((entry, index) => (
                          <Cell key={`status-${entry.name}`} fill={STATUS_COLORS[index % STATUS_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </article>

              <article className="page-card report-chart-card">
                <h3>Doanh thu theo danh mục</h3>
                <div className="chart-wrap">
                  <ResponsiveContainer width="100%" height={280}>
                    <BarChart data={reports.categoryRevenue || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#ecd9c6" />
                      <XAxis dataKey="_id" stroke="#5f6675" />
                      <YAxis stroke="#5f6675" tickFormatter={(value) => `${Math.round(Number(value || 0) / 1000)}k`} />
                      <Tooltip formatter={(value) => `${formatVnd(value)} VND`} />
                      <Bar dataKey="revenue" name="Doanh thu" fill="#0f766e" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </article>

              <article className="page-card report-block">
                <h3>Top sản phẩm theo số lượng bán</h3>
                {!reports.topSellingProducts?.length ? <p>Chưa có dữ liệu.</p> : null}
                {(reports.topSellingProducts || []).map((item) => (
                  <div key={item._id || item.name} className="report-row">
                    <span>{item.name}</span>
                    <span>
                      {item.quantity || 0} sp | {formatVnd(item.revenue || 0)} VND
                    </span>
                  </div>
                ))}
              </article>

              <article className="page-card report-block">
                <h3>Top sản phẩm theo doanh thu</h3>
                {!reports.topRevenueProducts?.length ? <p>Chưa có dữ liệu.</p> : null}
                {(reports.topRevenueProducts || []).map((item) => (
                  <div key={item._id || item.name} className="report-row">
                    <span>{item.name}</span>
                    <span>
                      {item.quantity || 0} sp | {formatVnd(item.revenue || 0)} VND
                    </span>
                  </div>
                ))}
              </article>
            </section>
          </>
        ) : null}
      </section>

      <aside className="page-card admin-action-panel admin-report-sidebar">
        <div className="section-head">
          <h3>Bộ lọc báo cáo</h3>
          <button type="button" className="ghost-btn" onClick={() => setFiltersOpen((current) => !current)}>
            {filtersOpen ? "Thu gọn" : "Mở rộng"}
          </button>
        </div>

        {filtersOpen ? (
          <div className="admin-form">
            <label>
              Kỳ dữ liệu
              <select
                value={reportFilters.period}
                onChange={(event) =>
                  setReportFilters((current) => ({ ...current, period: event.target.value }))
                }
              >
                <option value="7d">7 ngày</option>
                <option value="30d">30 ngày</option>
                <option value="90d">90 ngày</option>
                <option value="180d">180 ngày</option>
                <option value="365d">365 ngày</option>
              </select>
            </label>

            <label>
              Nhóm dữ liệu
              <select
                value={reportFilters.bucket}
                onChange={(event) =>
                  setReportFilters((current) => ({ ...current, bucket: event.target.value }))
                }
              >
                <option value="auto">Tự động</option>
                <option value="day">Theo ngày</option>
                <option value="week">Theo tuần</option>
                <option value="month">Theo tháng</option>
              </select>
            </label>

            <label>
              Chỉ số biểu đồ xu hướng
              <select
                value={reportFilters.metric}
                onChange={(event) =>
                  setReportFilters((current) => ({ ...current, metric: event.target.value }))
                }
              >
                <option value="revenue">Doanh thu</option>
                <option value="orders">Số đơn</option>
              </select>
            </label>

            <label>
              Tỷ lệ phát triển theo
              <select
                value={reportFilters.growthMode}
                onChange={(event) =>
                  setReportFilters((current) => ({ ...current, growthMode: event.target.value }))
                }
              >
                <option value="day">Ngày</option>
                <option value="month">Tháng</option>
                <option value="year">Năm</option>
              </select>
            </label>
          </div>
        ) : (
          <p className="muted-text">Mở rộng để đổi kỳ thời gian và chỉ số hiển thị.</p>
        )}
      </aside>
    </section>
  );
};

export default AdminReportsModulePage;
