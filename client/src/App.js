import React, { useEffect, useState } from 'react';
import { Routes, Route, Link, Navigate, useNavigate } from 'react-router-dom';
import AuthProvider, { useAuth } from './AuthContext';
import Landing from './pages/Landing';
import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import ResetPassword from './pages/auth/ResetPassword';
import StudentDashboard from './pages/student/Dashboard';
import StudentResults from './pages/student/Results';
import InstitutionDashboard from './pages/institution/Dashboard';
import CompanyDashboard from './pages/company/Dashboard';
import AdminDashboard from './pages/admin/Dashboard';
import Footer from './components/Footer';
import Loading from './components/Loading';
import { getMe } from './api';
import { signOut } from 'firebase/auth';
import { auth } from './firebase';

/* ------------------------------------------------------------------
   🔧 GLOBAL FIRESTORE LISTENER MANAGEMENT
------------------------------------------------------------------ */
window._firestoreUnsubs = window._firestoreUnsubs || [];

export const registerUnsub = (fn) => {
  if (typeof fn === "function") window._firestoreUnsubs.push(fn);
};

export const clearAllListeners = () => {
  window._firestoreUnsubs.forEach((fn) => {
    try {
      fn();
    } catch {}
  });
  window._firestoreUnsubs = [];
  console.log("🧹 All Firestore listeners cleared");
};

/* ------------------------------------------------------------------
   🔝 NAVBAR COMPONENT
------------------------------------------------------------------ */
function Nav() {
  const { user } = useAuth();
  const [profile, setProfile] = useState(null);
  const nav = useNavigate();

  useEffect(() => {
    if (!user) { setProfile(null); return; }
    (async () => {
      try {
        const me = await getMe();
        setProfile(me.user);
      } catch (e) {
        console.error("Failed to load profile", e);
      }
    })();
  }, [user]);

  const handleLogout = async () => {
    try {
      clearAllListeners(); // 🧹 stop all Firestore snapshot listeners before logout
      await signOut(auth);
      setProfile(null);
      nav("/"); // redirect to home after logout
      console.log("✅ User signed out safely");
    } catch (e) {
      console.error("❌ Logout error:", e);
    }
  };

  return (
    <div className="nav container">
      <Link to="/" style={{ fontWeight: 700 }}>Lesotho Career Platform</Link>
      <div style={{ display: 'flex', gap: 10, alignItems: "center" }}>
        {profile ? (
          <>
            <span style={{ color: "#a8b3cf" }}>
              Welcome, <strong>{profile.name}</strong>
            </span>
            <button onClick={handleLogout} style={{ background: "#1f2a44" }}>Logout</button>
          </>
        ) : (
          <>
            <Link to="/login">Login</Link>
            <Link to="/register">Register</Link>
          </>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------
   🧱 ROLE GUARD
------------------------------------------------------------------ */
function Guard({ role, children }) {
  const { user, loading } = useAuth();
  const [profile, setProfile] = useState(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    async function loadProfile() {
      if (!user) { setProfile(null); setChecking(false); return; }
      try {
        const me = await getMe();
        console.log("🔎 Guard loaded user:", me.user);
        setProfile(me.user);
      } catch (e) {
        console.error("❌ Guard failed to load profile", e);
      } finally {
        setChecking(false);
      }
    }
    loadProfile();
  }, [user]);

  if (loading || checking) return <div className="container"><Loading fullScreen={false} /></div>;
  if (!user) return <Navigate to="/login" replace />;
  if (role && profile?.role !== role) return <Navigate to="/" replace />;
  return children;
}

/* ------------------------------------------------------------------
   🔁 AUTO-REDIRECT TO DASHBOARD
------------------------------------------------------------------ */
function AutoRedirect() {
  const { user, loading } = useAuth();
  const [profile, setProfile] = useState(null);
  const nav = useNavigate();

  useEffect(() => {
    if (loading || !user) return;
    (async () => {
      try {
        const me = await getMe();
        setProfile(me.user);
        const role = me.user?.role;
        if (role === "student") nav("/student");
        else if (role === "institution") nav("/institution");
        else if (role === "company") nav("/company");
        else if (role === "admin") nav("/admin");
      } catch (e) {
        console.error("❌ AutoRedirect failed", e);
      }
    })();
  }, [user, loading, nav]);

  return <Landing />;
}

/* ------------------------------------------------------------------
   🚀 MAIN APP
------------------------------------------------------------------ */
export default function App() {
  return (
    <AuthProvider>
      <Nav />
      <Routes>
        <Route path="/" element={<AutoRedirect />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/reset-password" element={<ResetPassword />} />

        <Route path="/student" element={<Guard role="student"><StudentDashboard /></Guard>} />
        <Route path="/student/results" element={<Guard role="student"><StudentResults /></Guard>} />
        <Route path="/institution" element={<Guard role="institution"><InstitutionDashboard /></Guard>} />
        <Route path="/company" element={<Guard role="company"><CompanyDashboard /></Guard>} />
        <Route path="/admin" element={<Guard role="admin"><AdminDashboard /></Guard>} />
      </Routes>
      <Footer />
    </AuthProvider>
  );
}
