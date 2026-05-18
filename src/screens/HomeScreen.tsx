import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/AppNavigator';
import { TEMPLATES } from '../templates';
import { useApp } from '../context/AppContext';

type Props = NativeStackScreenProps<RootStackParamList, 'Home'>;

export default function HomeScreen({ navigation }: Props) {
  const { setSelectedTemplate, setPhotos, setGeneratedDocument, apiKey } = useApp();

  const reset = () => {
    setPhotos([]);
    setGeneratedDocument(null);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Rapports & PV</Text>
          <Text style={styles.subtitle}>
            Photographiez vos notes manuscrites et générez le document rempli.
          </Text>
        </View>

        {!apiKey && (
          <View style={styles.warning}>
            <Text style={styles.warningText}>
              Clé API Anthropic non configurée. Allez dans Paramètres pour la définir.
            </Text>
          </View>
        )}

        <Text style={styles.sectionTitle}>1. Sélectionnez le type de document</Text>
        {TEMPLATES.map((template) => (
          <TouchableOpacity
            key={template.id}
            style={styles.card}
            onPress={() => {
              reset();
              setSelectedTemplate(template);
              navigation.navigate('BlankTemplate');
            }}
          >
            <View style={styles.cardHeader}>
              <Text style={styles.badge}>
                {template.type === 'rapport' ? 'RAPPORT' : 'PV'}
              </Text>
              <Text style={styles.cardTitle}>{template.title}</Text>
            </View>
            <Text style={styles.cardDescription}>{template.description}</Text>
          </TouchableOpacity>
        ))}

        <TouchableOpacity
          style={styles.settingsButton}
          onPress={() => navigation.navigate('Settings')}
        >
          <Text style={styles.settingsButtonText}>⚙ Paramètres (clé API)</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f5f5f7' },
  container: { padding: 16, paddingBottom: 32 },
  header: { marginBottom: 24, marginTop: 8 },
  title: { fontSize: 28, fontWeight: 'bold', color: '#1a1a1a' },
  subtitle: { fontSize: 14, color: '#666', marginTop: 6 },
  warning: {
    backgroundColor: '#fff3cd',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
    borderLeftWidth: 4,
    borderLeftColor: '#f0ad4e',
  },
  warningText: { color: '#856404', fontSize: 13 },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1a1a1a',
    marginBottom: 12,
    marginTop: 8,
  },
  card: {
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  badge: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#fff',
    backgroundColor: '#007aff',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
    marginRight: 8,
  },
  cardTitle: { fontSize: 16, fontWeight: '600', color: '#1a1a1a', flex: 1 },
  cardDescription: { fontSize: 13, color: '#666', lineHeight: 18 },
  settingsButton: {
    marginTop: 24,
    padding: 14,
    alignItems: 'center',
  },
  settingsButtonText: { color: '#007aff', fontSize: 14 },
});
