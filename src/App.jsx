import { Link, Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import Shell from './components/Shell.jsx';
import { Spinner } from './ui.jsx';
import Login from './pages/Login.jsx';
import FacultyDashboard from './pages/FacultyDashboard.jsx';
import ChooseRequest from './pages/ChooseRequest.jsx';
import RequestPage from './pages/RequestPage.jsx';
import CoordinatorDashboard from './pages/CoordinatorDashboard.jsx';
import ReviewQueue from './pages/ReviewQueue.jsx';
import Programs from './pages/Programs.jsx';
import ProgramWorkspace from './pages/ProgramWorkspace.jsx';
import Reports from './pages/Reports.jsx';
import Setup from './pages/Setup.jsx';
import SetupIndicators from './pages/SetupIndicators.jsx';
import HeadDashboard from './pages/HeadDashboard.jsx';
import AssignRequest from './pages/AssignRequest.jsx';

const HOME = { faculty: FacultyDashboard, head: HeadDashboard, coordinator: CoordinatorDashboard };

function Home() {
  const { user } = useAuth();
  const Page = HOME[user.role];
  return <Page />;
}

// FR-AUTH-002: a page is only reachable by the roles that may use it.
function Only({ roles, children }) {
  const { user } = useAuth();
  if (!roles.includes(user.role)) {
    return (
      <div className="empty"><strong>You do not have access to this page</strong>
        <p>Your role ({user.role}) cannot use it. <Link to="/">Go to your dashboard</Link></p></div>
    );
  }
  return children;
}

function Protected() {
  const { user, booting } = useAuth();
  if (booting) return <div className="boot"><Spinner /></div>;
  if (!user) return <Navigate to="/login" replace />;
  return <Shell />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<Protected />}>
        <Route index element={<Home />} />
        <Route path="submit" element={<Only roles={['faculty']}><ChooseRequest /></Only>} />
        <Route path="requests/:id" element={<Only roles={['faculty']}><RequestPage /></Only>} />
        <Route path="assign" element={<Only roles={['head']}><AssignRequest /></Only>} />
        <Route path="status" element={<Only roles={['head']}><ProgramWorkspace mode="head" /></Only>} />
        <Route path="review/:id?" element={<Only roles={['coordinator']}><ReviewQueue /></Only>} />
        <Route path="programs" element={<Only roles={['coordinator']}><Programs /></Only>} />
        <Route path="programs/:programId" element={<Only roles={['coordinator']}><ProgramWorkspace mode="coordinator" /></Only>} />
        <Route path="reports" element={<Only roles={['head', 'coordinator']}><Reports /></Only>} />
        <Route path="setup" element={<Only roles={['coordinator']}><Setup /></Only>} />
        <Route path="setup/indicators" element={<Only roles={['coordinator']}><SetupIndicators /></Only>} />
        <Route path="*" element={<div className="empty"><strong>Page not found</strong><p><Link to="/">Go to your dashboard</Link></p></div>} />
      </Route>
    </Routes>
  );
}
