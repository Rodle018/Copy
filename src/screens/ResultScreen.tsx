import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  SafeAreaView,
} from 'react-native';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/AppNavigator';
import { useApp } from '../context/AppContext';

type Props = NativeStackScreenProps<RootStackParamList, 'Result'>;

export default function ResultScreen({ navigation }: Props) {
  const { generatedDocument, selectedTemplate, setPhotos, setGeneratedDocument } = useApp();

  const download = async () => {
    if (!generatedDocument || !selectedTemplate) return;
    try {
      const safeTitle = selectedTemplate.title.replace(/[^a-zA-Z0-9]/g, '_');
      const timestamp = new Date().toISOString().split('T')[0];
      const filename = `${safeTitle}_${timestamp}.txt`;
      const fileUri = `${FileSystem.documentDirectory}${filename}`;

      await FileSystem.writeAsStringAsync(fileUri, generatedDocument, {
        encoding: FileSystem.EncodingType.UTF8,
      });

      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(fileUri, {
          mimeType: 'text/plain',
          dialogTitle: 'Télécharger le document',
        });
      } else {
        Alert.alert(
          'Document enregistré',
          `Fichier sauvegardé localement : ${filename}`,
        );
      }
    } catch (err: any) {
      Alert.alert('Erreur', err?.message ?? "Impossible de télécharger.");
    }
  };

  const restart = () => {
    setPhotos([]);
    setGeneratedDocument(null);
    navigation.popToTop();
  };

  if (!generatedDocument) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.empty}>
          <Text>Aucun document généré.</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>Document généré</Text>
        <Text style={styles.subtitle}>
          {selectedTemplate?.title} — Vérifiez le contenu avant de télécharger.
        </Text>

        <View style={styles.documentBox}>
          <Text style={styles.documentContent}>{generatedDocument}</Text>
        </View>

        <TouchableOpacity style={styles.primaryButton} onPress={download}>
          <Text style={styles.primaryButtonText}>⬇ Télécharger / Partager</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.secondaryButton} onPress={restart}>
          <Text style={styles.secondaryButtonText}>↻ Nouveau document</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f5f5f7' },
  container: { padding: 16, paddingBottom: 32 },
  empty: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  title: { fontSize: 22, fontWeight: 'bold', color: '#1a1a1a' },
  subtitle: { fontSize: 13, color: '#666', marginTop: 6, marginBottom: 16 },
  documentBox: {
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    marginBottom: 16,
  },
  documentContent: {
    fontSize: 13,
    color: '#1a1a1a',
    fontFamily: 'Courier',
    lineHeight: 20,
  },
  primaryButton: {
    backgroundColor: '#34c759',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 12,
  },
  primaryButtonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  secondaryButton: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#007aff',
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  secondaryButtonText: { color: '#007aff', fontSize: 15, fontWeight: '600' },
});
