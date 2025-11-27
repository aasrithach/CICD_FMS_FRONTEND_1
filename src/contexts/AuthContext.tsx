// src/contexts/AuthContext.tsx
import React, { createContext, useContext, useReducer, useEffect, ReactNode } from 'react';
import api from '../services/api';

type User = { id: string; name: string; email: string; role?: string };
type State = { user: User | null; isAuthenticated: boolean; loading: boolean };
type Action =
  | { type: 'SET_USER'; payload: User }
  | { type: 'LOGOUT' }
  | { type: 'SET_LOADING'; payload: boolean };

const initialState: State = { user: null, isAuthenticated: false, loading: true };

const AuthContext = createContext<any>(null);

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'SET_USER': return { ...state, user: action.payload, isAuthenticated: true, loading: false };
    case 'LOGOUT': return { ...state, user: null, isAuthenticated: false, loading: false };
    case 'SET_LOADING': return { ...state, loading: action.payload };
    default: return state;
  }
}

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [state, dispatch] = useReducer(reducer, initialState);

  // Restore session: call GET /auth/me if token present
  useEffect(() => {
    const init = async () => {
      const token = localStorage.getItem('token');
      if (!token) {
        dispatch({ type: 'SET_LOADING', payload: false });
        return;
      }
      dispatch({ type: 'SET_LOADING', payload: true });
      try {
        // api interceptor will attach token from localStorage
        const res = await api.get('/auth/me'); // backend: GET /auth/me

        // avoid TS optional chaining typing issue by coercing to any
        const anyData: any = res.data;
        const u = anyData.user || anyData;

        if (u) {
          dispatch({
            type: 'SET_USER',
            payload: { id: u.id || u._id || String(u.id || u._id), name: u.name, email: u.email, role: u.role },
          });
        } else {
          // unexpected shape
          localStorage.removeItem('token');
          dispatch({ type: 'LOGOUT' });
        }
      } catch (err) {
        localStorage.removeItem('token');
        dispatch({ type: 'LOGOUT' });
      }
    };
    init();
  }, []);

  const login = async (email: string, password: string) => {
    try {
      const res = await api.post('/auth/login', { email, password });
      const data: any = res.data;
      // store token if backend returns it
      if (data?.token) localStorage.setItem('token', data.token);
      const u = data?.user || data;
      const user: User = { id: u.id || u._id || String(u.id || u._id), name: u.name, email: u.email, role: u.role };
      localStorage.setItem('user', JSON.stringify(user));
      dispatch({ type: 'SET_USER', payload: user });
      return data;
    } catch (err) {
      // rethrow so caller can inspect err.response.status/message
      throw err;
    }
  };

  const signup = async (name: string, email: string, password: string, role = 'CUSTOMER') => {
    try {
      const res = await api.post('/auth/signup', { name, email, password, role });
      const data: any = res.data;
      if (data?.token) localStorage.setItem('token', data.token);
      const u = data?.user || data;
      const user: User = { id: u.id || u._id || String(u.id || u._id), name: u.name, email: u.email, role: u.role };
      localStorage.setItem('user', JSON.stringify(user));
      dispatch({ type: 'SET_USER', payload: user });
      return data;
    } catch (err) {
      throw err;
    }
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    dispatch({ type: 'LOGOUT' });
  };

  return (
    <AuthContext.Provider value={{ ...state, login, signup, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
