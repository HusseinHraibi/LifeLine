import './App.css';
import { useEffect } from 'react';
import { BrowserRouter, HashRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import Home from './pages/Home';
import About from './pages/About';
import Features from './pages/Features';
import Contact from './pages/Contact';
import Requests from './pages/Requests';
import AuthPage from './pages/AuthPage';
import { AdminDashboard, UserDashboard } from './pages/Dashboard';
import { AuthProvider, useAuth } from './auth/AuthContext';
import NavBar from './components/NavBar';
import Footer from './components/Footer';

function RequireAuth() {
  const { user } = useAuth();
  return user ? <Outlet /> : <Navigate to="/login" replace />;
}

function RequireAdmin() {
  const { user } = useAuth();
  return user.role === 'admin' ? <Outlet /> : <Navigate to="/dashboard" replace />;
}

function RequireUser() {
  const { user } = useAuth();
  return user.role === 'user' ? <Outlet /> : <Navigate to="/admin" replace />;
}

function ScrollToSection() {
  const location = useLocation();

  useEffect(() => {
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, [location]);

  return null;
}

function App() {
  const Router = process.env.REACT_APP_HASH_ROUTER === 'true' ? HashRouter : BrowserRouter;
  return (
    <Router>
      <ScrollToSection />
      <AuthProvider>
        <div className="App">
          <NavBar />
          <Routes>
            <Route path="/login" element={<AuthPage key="login" />} />
            <Route path="/register" element={<AuthPage key="register" register />} />
            <Route path="/requests" element={<Requests />} />
            <Route element={<RequireAuth />}>
              <Route element={<RequireUser />}>
                <Route path="/" element={<Home />} />
                <Route path="/about" element={<About />} />
                <Route path="/features" element={<Features />} />
                <Route path="/contact" element={<Contact />} />
                <Route path="/dashboard" element={<UserDashboard />} />
              </Route>
              <Route element={<RequireAdmin />}>
                <Route path="/admin" element={<AdminDashboard />} />
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
          <Footer />
        </div>
      </AuthProvider>
    </Router>
  );
}

export default App;
