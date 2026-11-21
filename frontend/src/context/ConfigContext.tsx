import React, { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../services/api';

interface ConfigContextType {
  demoMode: boolean;
  loading: boolean;
}

const ConfigContext = createContext<ConfigContextType>({
  demoMode: false,
  loading: true,
});

export const ConfigProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [demoMode, setDemoMode] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    api.getConfig()
      .then((cfg) => {
        setDemoMode(Boolean(cfg.demo_mode));
      })
      .catch(() => {
        setDemoMode(false);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  return (
    <ConfigContext.Provider value={{ demoMode, loading }}>
      {children}
    </ConfigContext.Provider>
  );
};

export const useConfig = () => useContext(ConfigContext);
