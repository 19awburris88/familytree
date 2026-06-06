import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import Layout from "./components/Layout";
import ProtectedRoute from "./components/ProtectedRoute";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Home from "./pages/Home";
import Members from "./pages/Members";
import MemberDetail from "./pages/MemberDetail";
import Memories from "./pages/Memories";
import FamilyTree from "./pages/FamilyTree";
import Timeline from "./pages/Timeline";
import Gallery from "./pages/Gallery";
import Documents from "./pages/Documents";
import FunFacts from "./pages/FunFacts";
import Settings from "./pages/Settings";

function AppRoutes() {
  const { user } = useAuth();

  return (
    <Routes>
      {/* Public auth routes — redirect to home if already logged in */}
      <Route path="/login"    element={user ? <Navigate to="/" replace /> : <Login />} />
      <Route path="/register" element={user ? <Navigate to="/" replace /> : <Register />} />

      {/* Protected app routes */}
      <Route path="/" element={<ProtectedRoute><Layout /></ProtectedRoute>}>
        <Route index element={<Home />} />
        <Route path="members" element={<Members />} />
        <Route path="members/:id" element={<MemberDetail />} />
        <Route path="memories" element={<Memories />} />
        <Route path="tree" element={<FamilyTree />} />
        <Route path="timeline" element={<Timeline />} />
        <Route path="gallery" element={<Gallery />} />
        <Route path="documents" element={<Documents />} />
        <Route path="fun-facts" element={<FunFacts />} />
        <Route path="settings" element={<Settings />} />
      </Route>
    </Routes>
  );
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
