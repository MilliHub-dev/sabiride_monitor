import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/Login';
import Home from './pages/Home';
import Overview from './pages/Overview';
import Agents from './pages/Agents';
import Messages from './pages/Messages';
import Roles from './pages/Roles';
import Rides from './pages/Rides';
import AllRides from './pages/AllRides';
import Drivers from './pages/Drivers';
import Deliveries from './pages/Deliveries';
import Ratings from './pages/Ratings';
import Wallets from './pages/Wallets';
import Transactions from './pages/Transactions';
import Subscriptions from './pages/Subscriptions';
import Revenue from './pages/Revenue';
import Discounts from './pages/Discounts';
import Fares from './pages/Fares';
import Zones from './pages/Zones';
import OnlineBonus from './pages/OnlineBonus';
import ReferralSettings from './pages/ReferralSettings';
import Passengers from './pages/Passengers';
import Referrals from './pages/Referrals';
import Streams from './pages/Streams';
import IdentityChecks from './pages/IdentityChecks';
import NotificationHistory from './pages/NotificationHistory';
import ScheduledTasks from './pages/ScheduledTasks';
import TestTraffic from './pages/TestTraffic';
import AppShell from './components/layout/AppShell';
import ProtectedRoute from './components/layout/ProtectedRoute';
import ErrorBoundary from './components/ErrorBoundary';

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <AppShell />
              </ProtectedRoute>
            }
          >
            <Route index element={<Overview />} />
            <Route path="live-map" element={<Home />} />
            <Route path="rides" element={<Rides />} />
            <Route path="all-rides" element={<AllRides />} />
            <Route path="deliveries" element={<Deliveries />} />
            <Route path="ratings" element={<Ratings />} />
            <Route path="drivers" element={<Drivers />} />
            <Route path="passengers" element={<Passengers />} />
            <Route path="referrals" element={<Referrals />} />
            <Route path="identity-checks" element={<IdentityChecks />} />
            <Route path="streams" element={<Streams />} />
            <Route path="wallets" element={<Wallets />} />
            <Route path="transactions" element={<Transactions />} />
            <Route path="subscriptions" element={<Subscriptions />} />
            <Route path="revenue" element={<Revenue />} />
            <Route path="discounts" element={<Discounts />} />
            <Route path="fares" element={<Fares />} />
            <Route path="zones" element={<Zones />} />
            <Route path="online-bonus" element={<OnlineBonus />} />
            <Route path="referral-points" element={<ReferralSettings />} />
            <Route path="roles" element={<Roles />} />
            <Route path="messages" element={<Messages />} />
            <Route path="notifications" element={<NotificationHistory />} />
            <Route path="scheduled-tasks" element={<ScheduledTasks />} />
            <Route path="test-traffic" element={<TestTraffic />} />
            <Route path="agents" element={<Agents />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
