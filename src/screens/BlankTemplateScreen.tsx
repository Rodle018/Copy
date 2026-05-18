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
import { useApp } from '../context/AppContext';

type Props = NativeStackScreenProps<RootStackParamList, 'BlankTemplate'>;

export default function BlankTemplateScreen({ navigation }: Props) {
  const { selectedTemplate } = useApp();

  if (!selectedTemplate) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.empty}>
          <Text>Aucun modèle sélectionné.</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Home')}>
            <Text style={styles.link}>Retour à l'accueil</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>{selectedTemplate.title}</Text>
        <Text style={styles.description}>{selectedTemplate.description}</Text>

        <View style={styles.documentBox}>
          <Text style={styles.documentLabel}>MODÈLE VIERGE</Text>
          <Text style={styles.documentContent}>{selectedTemplate.blankContent}</Text>
        </View>

        <TouchableOpacity
          style={styles.primaryButton}
          onPress={() => navigation.navigate('Camera')}
        >
          <Text style={styles.primaryButtonText}>📷 Photographier les notes</Text>
        </TouchableOpacity>

        <Text style={styles.hint}>
          Vous pourrez prendre une ou plusieurs photos de vos notes manuscrites.
          Claude analysera les notes pour remplir ce document.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f5f5f7' },
  container: { padding: 16, paddingBottom: 32 },
  empty: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  link: { color: '#007aff', marginTop: 12 },
  title: { fontSize: 22, fontWeight: 'bold', color: '#1a1a1a' },
  description: { fontSize: 14, color: '#666', marginTop: 6, marginBottom: 16 },
  documentBox: {
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    marginBottom: 20,
  },
  documentLabel: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#999',
    marginBottom: 10,
    letterSpacing: 1,
  },
  documentContent: {
    fontSize: 13,
    color: '#333',
    fontFamily: 'Courier',
    lineHeight: 20,
  },
  primaryButton: {
    backgroundColor: '#007aff',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  primaryButtonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  hint: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
    marginTop: 12,
    fontStyle: 'italic',
  },
});
