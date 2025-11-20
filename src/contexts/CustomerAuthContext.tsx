import { createContext, useContext, useState, useEffect, ReactNode } from 'react';

interface CustomerUser {
  id: string;
  name: string;
  email: string;
  registeredAt: string;
}

interface CustomerAccount extends CustomerUser {
  passwordHash: string;
}

interface CustomerAuthContextType {
  user: CustomerUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  register: (name: string, email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
}

const CustomerAuthContext = createContext<CustomerAuthContextType | undefined>(undefined);

const CUSTOMER_SESSION_KEY = 'rondal_customer_session';
const CUSTOMER_ACCOUNTS_KEY = 'rondal_customer_accounts';

const canUseStorage = typeof window !== 'undefined';

const hashPassword = (value: string) => {
  if (!canUseStorage) return value;
  return btoa(value);
};

const loadAccounts = (): CustomerAccount[] => {
  if (!canUseStorage) return [];
  try {
    const saved = localStorage.getItem(CUSTOMER_ACCOUNTS_KEY);
    return saved ? JSON.parse(saved) : [];
  } catch {
    return [];
  }
};

const persistAccounts = (accounts: CustomerAccount[]) => {
  if (!canUseStorage) return;
  localStorage.setItem(CUSTOMER_ACCOUNTS_KEY, JSON.stringify(accounts));
};

const buildCustomer = (account: CustomerAccount): CustomerUser => ({
  id: account.id,
  name: account.name,
  email: account.email,
  registeredAt: account.registeredAt,
});

const generateId = () => {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `cust-${Date.now()}`;
};

export function CustomerAuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<CustomerUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!canUseStorage) {
      setIsLoading(false);
      return;
    }

    try {
      const stored = localStorage.getItem(CUSTOMER_SESSION_KEY);
      if (stored) {
        setUser(JSON.parse(stored));
      }
    } catch (error) {
      console.error('Error leyendo sesión de cliente:', error);
      localStorage.removeItem(CUSTOMER_SESSION_KEY);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const login = async (email: string, password: string) => {
    const sanitizedEmail = email.trim().toLowerCase();
    const sanitizedPassword = password.trim();

    if (!sanitizedEmail || !sanitizedPassword) {
      return { success: false, error: 'Email y contraseña son obligatorios' };
    }
    if (sanitizedPassword.length < 6) {
      return { success: false, error: 'La contraseña debe tener al menos 6 caracteres' };
    }

    await new Promise(resolve => setTimeout(resolve, 400));

    const accounts = loadAccounts();
    const account = accounts.find(acc => acc.email === sanitizedEmail);
    if (!account) {
      return { success: false, error: 'No existe una cuenta con ese email' };
    }

    if (account.passwordHash !== hashPassword(sanitizedPassword)) {
      return { success: false, error: 'Contraseña incorrecta' };
    }

    const customer = buildCustomer(account);
    setUser(customer);
    if (canUseStorage) {
      localStorage.setItem(CUSTOMER_SESSION_KEY, JSON.stringify(customer));
    }

    return { success: true };
  };

  const register = async (name: string, email: string, password: string) => {
    const sanitizedName = name.trim();
    const sanitizedEmail = email.trim().toLowerCase();
    const sanitizedPassword = password.trim();

    if (!sanitizedName) {
      return { success: false, error: 'El nombre es obligatorio' };
    }
    if (!sanitizedEmail || !/\S+@\S+\.\S+/.test(sanitizedEmail)) {
      return { success: false, error: 'Proporciona un email válido' };
    }
    if (sanitizedPassword.length < 6) {
      return { success: false, error: 'La contraseña debe tener al menos 6 caracteres' };
    }

    await new Promise(resolve => setTimeout(resolve, 400));

    const accounts = loadAccounts();
    if (accounts.some(acc => acc.email === sanitizedEmail)) {
      return { success: false, error: 'Ya existe una cuenta con ese email' };
    }

    const newAccount: CustomerAccount = {
      id: generateId(),
      name: sanitizedName,
      email: sanitizedEmail,
      registeredAt: new Date().toISOString(),
      passwordHash: hashPassword(sanitizedPassword),
    };

    persistAccounts([...accounts, newAccount]);

    const customer = buildCustomer(newAccount);
    setUser(customer);
    if (canUseStorage) {
      localStorage.setItem(CUSTOMER_SESSION_KEY, JSON.stringify(customer));
    }

    return { success: true };
  };

  const logout = () => {
    setUser(null);
    if (canUseStorage) {
      localStorage.removeItem(CUSTOMER_SESSION_KEY);
    }
  };

  const value: CustomerAuthContextType = {
    user,
    isAuthenticated: !!user,
    isLoading,
    login,
    register,
    logout,
  };

  return <CustomerAuthContext.Provider value={value}>{children}</CustomerAuthContext.Provider>;
}

export function useCustomerAuth() {
  const context = useContext(CustomerAuthContext);
  if (context === undefined) {
    throw new Error('useCustomerAuth debe usarse dentro de CustomerAuthProvider');
  }
  return context;
}
