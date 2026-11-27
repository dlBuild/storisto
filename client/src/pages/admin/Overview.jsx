
import { useEffect, useState } from 'react';
import { adminAPI } from '../../services/api';
import Spinner from '../../components/Spinner';
import { date } from '../../utils/format';

const STATUS = {
  PAID: 'bg-green-100 text-green-800',
  PENDING: 'bg-amber/30 text-amber-800',
  FAILED: 'bg-red-100 text-red-800',
  CANCELLED: 'bg-gray-200 text-gray-700',
};

const formatINR = (value) =>
  `₹${Number(value ?? 0).toLocaleString('en-IN', {
    maximumFractionDigits: 2,
  })}`;

function StatCard({ title, value, subtitle, icon }) {
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-navy-800/60">{title}</p>
        <span className="text-xl">{icon}</span>
      </div>
      <p className="text-2xl sm:text-3xl font-extrabold mt-3 break-words">
        {value}
      </p>
      <p className="text-xs text-navy-800/50 mt-2">{subtitle}</p>
    </div>
  );
}

export default function Overview() {
  const [s, setS] = useState(null);
  const [period, setPeriod] = useState('daily');
  const [error, setError] = useState(false);
  const [refreshCount, setRefreshCount] = useState(0);

  useEffect(() => {
    let active = true;

    setS(null);
    setError(false);

    adminAPI.stats({ period })
      .then((r) => {
        if (active) setS(r.data.stats);
      })
      .catch(() => {
        if (active) setError(true);
      });

    return () => {
      active = false;
    };
  }, [period, refreshCount]);

  if (error) {
    return (
      <div className="card p-8 text-center">
        <p className="font-bold">Unable to load dashboard</p>
        <p className="text-sm text-navy-800/60 mt-2">
          Please check your connection and try again.
        </p>
        <button
          className="btn-primary mt-4"
          onClick={() => setRefreshCount((v) => v + 1)}
        >
          Retry
        </button>
      </div>
    );
  }

  if (!s) return <Spinner />;

  const cards = [
    {
      title: 'Lifetime Revenue',
      value: formatINR(s.revenue),
      subtitle: 'All successfully paid orders',
      icon: '₹',
    },
    {
      title: "Today's Revenue",
      value: formatINR(s.todayRevenue),
      subtitle: `${s.todayPaidOrders ?? 0} paid orders today`,
      icon: '↗',
    },
    {
      title: 'Monthly Revenue',
      value: formatINR(s.monthlyRevenue),
      subtitle: `${s.monthlyPaidOrders ?? 0} paid orders this month`,
      icon: '▤',
    },
    {
      title: 'Yearly Revenue',
      value: formatINR(s.yearlyRevenue),
      subtitle: `${s.yearlyPaidOrders ?? 0} paid orders this year`,
      icon: '◷',
    },
    {
      title: 'Total Paid Orders',
      value: s.paidOrders ?? 0,
      subtitle: 'Successfully completed payments',
      icon: '✓',
    },
    {
      title: 'Total Users',
      value: s.users ?? 0,
      subtitle: `+${s.newUsersThisMonth ?? 0} registered this month`,
      icon: '♙',
    },
    {
      title: 'New Users Today',
      value: s.newUsersToday ?? 0,
      subtitle: 'New customer registrations',
      icon: '+',
    },
    {
      title: 'Total Products',
      value: s.products ?? 0,
      subtitle: 'Products in your database',
      icon: '▣',
    },
  ];

  const trend = s.revenueTrend || [];
  const maxRevenue = Math.max(
    ...trend.map((x) => Number(x.revenue) || 0),
    1
  );

  const formatLabel = (label) => {
    if (period === 'yearly') return label;

    if (period === 'monthly') {
      const [y, m] = label.split('-');
      return new Date(Number(y), Number(m) - 1).toLocaleDateString(
        'en-IN',
        { month: 'short', year: '2-digit' }
      );
    }

    const [y, m, d] = label.split('-');
    return `${d}/${m}`;
  };

  const recentOrders = s.recentOrders || [];

  return (
    <div className="space-y-8">

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-navy-800/50">
            Business performance
          </p>
          <h2 className="text-2xl font-extrabold mt-1">
            Overview
          </h2>
        </div>

        <button
          onClick={() => setRefreshCount((v) => v + 1)}
          className="text-sm font-bold text-sky-brand hover:underline"
        >
          Refresh Dashboard ↻
        </button>
      </div>

      {/* Statistics */}
      <section>
        <h3 className="font-extrabold mb-4">Business Summary</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {cards.map((card) => (
            <StatCard key={card.title} {...card} />
          ))}
        </div>
      </section>

      {/* Revenue chart */}
      <section className="card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div>
            <h3 className="font-extrabold text-lg">Revenue Analytics</h3>
            <p className="text-xs text-navy-800/50 mt-1">
              Successfully paid orders only
            </p>
          </div>

          <select
            className="input w-auto"
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
          >
            <option value="daily">Daily · 14 days</option>
            <option value="monthly">Monthly · 12 months</option>
            <option value="yearly">Yearly · 5 years</option>
          </select>
        </div>

        {trend.length === 0 ? (
          <p className="text-center py-12 text-sm text-navy-800/50">
            No paid revenue in this period.
          </p>
        ) : (
          <div className="space-y-4">
            {trend.map((item) => (
              <div key={item.label}>
                <div className="flex justify-between text-xs mb-1 gap-3">
                  <span className="text-navy-800/60">
                    {formatLabel(item.label)}
                  </span>
                  <span className="font-bold">
                    {formatINR(item.revenue)}
                  </span>
                </div>

                <div className="h-2.5 rounded-full bg-sky-soft overflow-hidden">
                  <div
                    className="h-full rounded-full bg-navy-800"
                    style={{
                      width: `${Math.max(
                        0,
                        (Number(item.revenue || 0) / maxRevenue) * 100
                      )}%`,
                    }}
                  />
                </div>

                <p className="text-[10px] text-navy-800/40 mt-1">
                  {item.orders ?? 0} paid orders
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Order status */}
      <section>
        <h3 className="font-extrabold mb-4">Order Statistics</h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {['PAID', 'PENDING', 'FAILED', 'CANCELLED'].map((status) => (
            <div className="card p-4" key={status}>
              <span className={`badge ${STATUS[status]}`}>
                {status}
              </span>
              <p className="text-2xl font-extrabold mt-3">
                {s.ordersByStatus?.[status] ?? 0}
              </p>
              <p className="text-xs text-navy-800/50 mt-1">
                Orders
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Recent orders */}
      <section>
        <h3 className="font-extrabold text-lg mb-4">Recent Orders</h3>

        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-navy-800/60 border-b border-navy-800/10">
                <th className="p-4">Product</th>
                <th className="p-4">Customer</th>
                <th className="p-4">Amount</th>
                <th className="p-4">Status</th>
                <th className="p-4">Date</th>
              </tr>
            </thead>

            <tbody>
              {recentOrders.length === 0 ? (
                <tr>
                  <td colSpan="5" className="p-6 text-center text-navy-800/50">
                    No orders yet.
                  </td>
                </tr>
              ) : (
                recentOrders.map((o) => (
                  <tr key={o.orderId} className="border-b border-navy-800/5">
                    <td className="p-4 font-semibold min-w-[150px]">
                      {o.productTitle}
                    </td>

                    <td className="p-4">
                      {o.user?.name || 'Deleted user'}
                      <p className="text-xs text-navy-800/50">
                        {o.user?.email || ''}
                      </p>
                    </td>

                    <td className="p-4 font-semibold">
                      {formatINR(o.amount)}
                    </td>

                    <td className="p-4">
                      <span className={`badge ${STATUS[o.status] || 'bg-gray-100'}`}>
                        {o.status}
                      </span>
                    </td>

                    <td className="p-4 whitespace-nowrap">
                      {date(o.createdAt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
