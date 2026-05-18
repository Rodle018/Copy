import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Template } from '../templates';

type AppState = {
  apiKey: string | null;
  setApiKey: (key: string) => Promise<void>;
  selectedTemplate: Template | null;
  setSelectedTemplate: (t: Template | null) => void;
  photos: string[];
  setPhotos: (photos: string[]) => void;
  generatedDocument: string | null;
  setGeneratedDocument: (doc: string | null) => void;
};

const AppContext = createContext<AppState | null>(null);

const API_KEY_STORAGE = '@anthropic_api_key';

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [apiKey, setApiKeyState] = useState<string | null>(null);
  const [selectedTemplate, setSelectedTemplate] = useState<Template | null>(null);
  const [photos, setPhotos] = useState<string[]>([]);
  const [generatedDocument, setGeneratedDocument] = useState<string | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(API_KEY_STORAGE).then((key) => {
      if (key) setApiKeyState(key);
    });
  }, []);

  const setApiKey = async (key: string) => {
    await AsyncStorage.setItem(API_KEY_STORAGE, key);
    setApiKeyState(key);
  };

  return (
    <AppContext.Provider
      value={{
        apiKey,
        setApiKey,
        selectedTemplate,
        setSelectedTemplate,
        photos,
        setPhotos,
        generatedDocument,
        setGeneratedDocument,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
