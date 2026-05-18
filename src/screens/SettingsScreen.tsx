import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Alert,
  SafeAreaView,
  ScrollView,
} from 'react-native';
import { useApp } from '../context/AppContext';

export default function SettingsScreen() {
  const { apiKey, setApiKey } = useApp();
  const [input, setInput] = useState(apiKey ?? '');
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!input.startsWith('sk-ant-')) {
      Alert.alert(
        'Clé invalide',
        'Une clé API Anthropic commence par "sk-ant-".',
      );
      return;
    }
    setSaving(true);
    try {
      await setApiKey(input.trim());
      Alert.alert('Enregistré', 'Clé API sauvegardée.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>Paramètres</Text>
        <Text style={styles.label}>Clé API Anthropic</Text>
        <TextInput
          style={styles.input}
          value={input}
          onChangeText={setInput}
          placeholder="sk-ant-..."
          autoCapitalize="none"
          autoCorrect={false}
          secureTextEntry
        />
        <Text style={styles.hint}>
          Obtenez une clé sur console.anthropic.com. Elle est stockée
          uniquement sur cet appareil.
        </Text>

        <TouchableOpacity
          style={[styles.button, saving && styles.buttonDisabled]}
          onPress={save}
          disabled={saving}
        >
          <Text style={styles.buttonText}>{saving ? 'Enregistrement...' : 'Enregistrer'}</Text>
        </TouchableOpacity>

        <View style={styles.warning}>
          <Text style={styles.warningTitle}>⚠ Sécurité</Text>
          <Text style={styles.warningText}>
            Cette clé est conservée localement sur votre téléphone. Pour un usage
            en production, utilisez un backend qui appelle l'API à votre place
            plutôt que d'exposer la clé sur les appareils des utilisateurs.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f5f5f7' },
  container: { padding: 16 },
  title: { fontSize: 22, fontWeight: 'bold', color: '#1a1a1a', marginBottom: 20 },
  label: { fontSize: 14, fontWeight: '600', color: '#1a1a1a', marginBottom: 8 },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
  },
  hint: { fontSize: 12, color: '#666', marginTop: 6, marginBottom: 16 },
  button: {
    backgroundColor: '#007aff',
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  buttonDisabled: { opacity: 0.5 },
  warning: {
    marginTop: 24,
    backgroundColor: '#fff3cd',
    padding: 14,
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#f0ad4e',
  },
  warningTitle: { fontWeight: '600', color: '#856404', marginBottom: 6 },
  warningText: { fontSize: 13, color: '#856404', lineHeight: 18 },
});
