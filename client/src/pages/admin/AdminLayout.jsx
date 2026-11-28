
import { NavLink, Outlet } from 'react-router-dom';
import {
  FiGrid,
  FiPackage,
  FiShoppingBag,
  FiUsers,
  FiEdit3,
} from 'react-icons/fi';

const links = [
  { to: '/admin', label: 'Overview', icon: FiGrid, end: true },
  { to: '/admin/orders', label: 'Orders & Payments', icon: FiShoppingBag },
  { to: '/admin/users', label: 'Customers', icon: FiUsers },
  { to: '/admin/products', label: 'Products', icon: FiPackage },
  { to: '/admin/content', label: 'Content Management', icon: FiEdit3 },
];

export default function AdminLayout() {
  return (
    <div className="container-storiisto py-8 sm:py-10">
      <div className="mb-7">
        <p className="text-sm text-navy-800/50">storiisto Management</p>
        <h1 className="text-2xl sm:text-3xl font-extrabold mt-1">
          Admin Dashboard
        </h1>
        <p className="text-sm text-navy-800/60 mt-2">
          Manage your business, customers, products and payments.
        </p>
      </div>

      <div className="grid lg:grid-cols-[220px_minmax(0,1fr)] gap-6 lg:gap-8">
        <nav className="flex lg:flex-col gap-2 overflow-x-auto pb-2 lg:pb-0">
          {links.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold whitespace-nowrap transition ${
                  isActive
                    ? 'bg-navy-800 text-white shadow-sm'
                    : 'bg-white text-navy-800/70 hover:bg-sky-soft'
                }`
              }
            >
              <Icon size={17} />
              {label}
            </NavLink>
          ))}
        </nav>

        <section className="min-w-0">
          <Outlet />
        </section>
      </div>
    </div>
  );
}



//OLDER CODE
// import { NavLink, Outlet } from 'react-router-dom';

// const links = [['/admin', 'Overview', true], ['/admin/products', 'Products'], ['/admin/orders', 'Orders & Payments'], ['/admin/users', 'Users'], ['/admin/content', 'Landing Content']];

// export default function AdminLayout() {
//   return (
//     <div className="container-storiisto py-10">
//       <h1 className="text-3xl font-extrabold mb-6">Admin Dashboard</h1>
//       <div className="grid lg:grid-cols-[220px_1fr] gap-8">
//         <nav className="flex lg:flex-col gap-2 overflow-x-auto">
//           {links.map(([to, label, end]) => (
//             <NavLink key={to} to={to} end={end} className={({ isActive }) => `px-4 py-2.5 rounded-lg text-sm font-bold whitespace-nowrap ${isActive ? 'bg-navy-800 text-white' : 'bg-white hover:bg-sky-soft'}`}>{label}</NavLink>
//           ))}
//         </nav>
//         <section className="min-w-0"><Outlet /></section>
//       </div>
//     </div>
//   );
// }
