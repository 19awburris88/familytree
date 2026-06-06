import { createContext, useContext, useState, useEffect } from "react";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser]       = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token    = localStorage.getItem("fl_token");
    const userData = localStorage.getItem("fl_user");
    if (token && userData) {
      try {
        setUser(JSON.parse(userData));
      } catch {
        localStorage.removeItem("fl_token");
        localStorage.removeItem("fl_user");
      }
    }
    setLoading(false);
  }, []);

  function login(token, userData) {
    localStorage.setItem("fl_token", token);
    localStorage.setItem("fl_user", JSON.stringify(userData));
    setUser(userData);
  }

  function logout() {
    localStorage.removeItem("fl_token");
    localStorage.removeItem("fl_user");
    setUser(null);
  }

  function getToken() {
    return localStorage.getItem("fl_token");
  }

  return (
    <AuthContext.Provider value={{ user, login, logout, getToken, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
