const User = require('../models/User');
const Product = require('../models/Product');
const Order = require('../models/Order');
const asyncHandler = require('../utils/asyncHandler');
const { syncOrderStatus } = require('../services/fulfillment');

const paginate = (q) => {
  const limit = Math.min(parseInt(q.limit, 10) || 20, 100);
  const page = Math.max(parseInt(q.page, 10) || 1, 1);
  return { limit, skip: (page - 1) * limit, page };
};
const esc = (s) => s.toString().slice(0, 60).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');


// All business reporting dates use Indian Standard Time.
const REPORT_TZ = 'Asia/Kolkata';
const IST_OFFSET = 330 * 60 * 1000;

function istParts(date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: REPORT_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  return Object.fromEntries(parts.map((p) => [p.type, p.value]));
}

function istStart(year, month, day = 1) {
  return new Date(Date.UTC(year, month - 1, day) - IST_OFFSET);
}

function reportStart(date, period) {
  const p = istParts(date);
  const year = Number(p.year);
  const month = Number(p.month);
  const day = Number(p.day);

  if (period === 'daily') return istStart(year, month, day - 13);
  if (period === 'monthly') return istStart(year, month - 11, 1);
  return istStart(year - 4, 1, 1);
}



exports.stats = asyncHandler(async (req, res) => {
  const now = new Date();
  const p = istParts(now);

  const todayStart = istStart(
    Number(p.year),
    Number(p.month),
    Number(p.day)
  );

  const monthStart = istStart(Number(p.year), Number(p.month));
  const yearStart = istStart(Number(p.year), 1);

  const period = ['daily', 'monthly', 'yearly'].includes(req.query.period)
    ? req.query.period
    : 'daily';

  const trendStart = reportStart(now, period);

  const paidMatch = { status: 'PAID' };

  const [users, products, lifetime, today, month, year,
    ordersByStatus, recentOrders, newUsersToday,
    newUsersThisMonth, trend] = await Promise.all([

    User.countDocuments({ role: 'user' }),

    Product.countDocuments(),

    Order.aggregate([
      { $match: paidMatch },
      {
        $group: {
          _id: null,
          revenue: { $sum: '$amount' },
          count: { $sum: 1 },
        },
      },
    ]),

    Order.aggregate([
      { $match: { ...paidMatch, paidAt: { $gte: todayStart } } },
      { $group: { _id: null, revenue: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]),

    Order.aggregate([
      { $match: { ...paidMatch, paidAt: { $gte: monthStart } } },
      { $group: { _id: null, revenue: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]),

    Order.aggregate([
      { $match: { ...paidMatch, paidAt: { $gte: yearStart } } },
      { $group: { _id: null, revenue: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]),

    Order.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),

    Order.find()
      .sort({ createdAt: -1 })
      .limit(8)
      .populate('user', 'name email')
      .select('orderId productTitle amount status gateway createdAt paidAt user'),

    User.countDocuments({
      role: 'user',
      createdAt: { $gte: todayStart },
    }),

    User.countDocuments({
      role: 'user',
      createdAt: { $gte: monthStart },
    }),

    Order.aggregate([
      {
        $match: {
          ...paidMatch,
          paidAt: { $gte: trendStart, $lte: now },
        },
      },
      {
        $group: {
          _id: {
            $dateToString: {
              date: '$paidAt',
              format: period === 'daily'
                ? '%Y-%m-%d'
                : period === 'monthly'
                  ? '%Y-%m'
                  : '%Y',
              timezone: REPORT_TZ,
            },
          },
          revenue: { $sum: '$amount' },
          orders: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
  ]);

  res.json({
    success: true,
    stats: {
      users,
      products,

      revenue: lifetime[0]?.revenue || 0,
      paidOrders: lifetime[0]?.count || 0,

      todayRevenue: today[0]?.revenue || 0,
      todayPaidOrders: today[0]?.count || 0,

      monthlyRevenue: month[0]?.revenue || 0,
      monthlyPaidOrders: month[0]?.count || 0,

      yearlyRevenue: year[0]?.revenue || 0,
      yearlyPaidOrders: year[0]?.count || 0,

      newUsersToday,
      newUsersThisMonth,

      ordersByStatus: Object.fromEntries(
        ordersByStatus.map((s) => [s._id, s.count])
      ),

      revenueTrend: trend.map((item) => ({
        label: item._id,
        revenue: item.revenue,
        orders: item.orders,
      })),

      trendPeriod: period,
      recentOrders,
    },
  });
  console.log('UPDATED storiist STATS CONTROLLER RUNNING');
});


/* Manage Users */
exports.users = asyncHandler(async (req, res) => {
  const { limit, skip } = paginate(req.query);
  const filter = {};
  if (req.query.q) {
    const rx = { $regex: esc(req.query.q), $options: 'i' };
    filter.$or = [{ name: rx }, { email: rx }];
  }
  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);
  res.json({ success: true, total, users });
});

exports.toggleUser = asyncHandler(async (req, res) => {
  if (req.params.id === req.user.id) return res.status(400).json({ success: false, message: 'You cannot deactivate your own account' });
  const user = await User.findById(req.params.id);
  if (!user) return res.status(404).json({ success: false, message: 'User not found' });
  user.isActive = !user.isActive;
  await user.save({ validateBeforeSave: false });
  res.json({ success: true, user });
});

/* Manage Orders and Payments */
exports.orders = asyncHandler(async (req, res) => {
  const { limit, skip } = paginate(req.query);
  const filter = {};
  if (['PENDING', 'PAID', 'FAILED', 'CANCELLED'].includes(req.query.status)) filter.status = req.query.status;
  if (req.query.q) filter.orderId = { $regex: esc(req.query.q), $options: 'i' };
  const [orders, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).populate('user', 'name email'),
    Order.countDocuments(filter),
  ]);
  res.json({ success: true, total, orders });
});

// Re-check a stuck order with the gateway
exports.verifyOrder = asyncHandler(async (req, res) => {
  const order = await Order.findOne({ orderId: req.params.orderId });
  if (!order) return res.status(404).json({ success: false, message: 'Order not found' });
  const updated = await syncOrderStatus(order);
  res.json({ success: true, status: updated.status });
});
