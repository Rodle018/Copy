import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Image,
  Alert,
  ActivityIndicator,
  SafeAreaView,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/AppNavigator';
import { useApp } from '../context/AppContext';
import { generateDocument } from '../services/claude';

type Props = NativeStackScreenProps<RootStackParamList, 'Camera'>;

export default function CameraScreen({ navigation }: Props) {
  const [permission, requestPermission] = useCameraPermissions();
  const [showCamera, setShowCamera] = useState(false);
  const [generating, setGenerating] = useState(false);
  const cameraRef = useRef<CameraView>(null);

  const { photos, setPhotos, selectedTemplate, apiKey, setGeneratedDocument } = useApp();

  if (!permission) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.center}>
          <ActivityIndicator />
        </View>
      </SafeAreaView>
    );
  }

  if (!permission.granted) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.center}>
          <Text style={styles.permText}>
            L'accès à la caméra est requis pour photographier vos notes.
          </Text>
          <TouchableOpacity style={styles.primaryButton} onPress={requestPermission}>
            <Text style={styles.primaryButtonText}>Autoriser la caméra</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const takePhoto = async () => {
    if (!cameraRef.current) return;
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.8 });
      if (photo) {
        setPhotos([...photos, photo.uri]);
        setShowCamera(false);
      }
    } catch (err) {
      Alert.alert('Erreur', "Impossible de prendre la photo.");
    }
  };

  const removePhoto = (index: number) => {
    setPhotos(photos.filter((_, i) => i !== index));
  };

  const generate = async () => {
    if (!apiKey) {
      Alert.alert(
        'Clé API manquante',
        'Configurez votre clé API Anthropic dans les paramètres.',
      );
      return;
    }
    if (!selectedTemplate) {
      Alert.alert('Erreur', 'Aucun modèle sélectionné.');
      return;
    }
    if (photos.length === 0) {
      Alert.alert('Aucune photo', 'Prenez au moins une photo de vos notes.');
      return;
    }

    setGenerating(true);
    try {
      const document = await generateDocument(apiKey, selectedTemplate, photos);
      setGeneratedDocument(document);
      navigation.navigate('Result');
    } catch (err: any) {
      Alert.alert('Erreur', err?.message ?? "Échec de la génération.");
    } finally {
      setGenerating(false);
    }
  };

  if (showCamera) {
    return (
      <View style={styles.cameraContainer}>
        <CameraView ref={cameraRef} style={styles.camera} facing="back">
          <SafeAreaView style={styles.cameraOverlay}>
            <TouchableOpacity
              style={styles.closeCamera}
              onPress={() => setShowCamera(false)}
            >
              <Text style={styles.closeCameraText}>✕</Text>
            </TouchableOpacity>
            <View style={styles.captureRow}>
              <TouchableOpacity style={styles.captureButton} onPress={takePhoto}>
                <View style={styles.captureInner} />
              </TouchableOpacity>
            </View>
          </SafeAreaView>
        </CameraView>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>Photos des notes</Text>
        <Text style={styles.subtitle}>
          {photos.length === 0
            ? 'Aucune photo. Prenez-en au moins une.'
            : `${photos.length} photo(s) capturée(s)`}
        </Text>

        <View style={styles.photoGrid}>
          {photos.map((uri, i) => (
            <View key={uri} style={styles.photoItem}>
              <Image source={{ uri }} style={styles.photo} />
              <TouchableOpacity
                style={styles.removeButton}
                onPress={() => removePhoto(i)}
              >
                <Text style={styles.removeText}>✕</Text>
              </TouchableOpacity>
            </View>
          ))}
        </View>

        <TouchableOpacity
          style={styles.secondaryButton}
          onPress={() => setShowCamera(true)}
          disabled={generating}
        >
          <Text style={styles.secondaryButtonText}>
            📷 {photos.length === 0 ? 'Prendre une photo' : 'Ajouter une photo'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.primaryButton,
            (photos.length === 0 || generating) && styles.buttonDisabled,
          ]}
          onPress={generate}
          disabled={photos.length === 0 || generating}
        >
          {generating ? (
            <View style={styles.row}>
              <ActivityIndicator color="#fff" />
              <Text style={[styles.primaryButtonText, { marginLeft: 8 }]}>
                Analyse en cours...
              </Text>
            </View>
          ) : (
            <Text style={styles.primaryButtonText}>
              ✨ Analyser & générer le document
            </Text>
          )}
        </TouchableOpacity>

        {photos.length === 0 && (
          <Text style={styles.hint}>
            Le bouton de génération se débloquera après la première photo.
          </Text>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f5f5f7' },
  container: { padding: 16, paddingBottom: 32 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  row: { flexDirection: 'row', alignItems: 'center' },
  permText: { textAlign: 'center', marginBottom: 16, color: '#333' },
  title: { fontSize: 22, fontWeight: 'bold', color: '#1a1a1a' },
  subtitle: { fontSize: 14, color: '#666', marginTop: 6, marginBottom: 16 },
  photoGrid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6 },
  photoItem: { width: '50%', padding: 6 },
  photo: { width: '100%', aspectRatio: 1, borderRadius: 8, backgroundColor: '#ddd' },
  removeButton: {
    position: 'absolute',
    top: 12,
    right: 12,
    backgroundColor: 'rgba(0,0,0,0.7)',
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  removeText: { color: '#fff', fontWeight: 'bold' },
  secondaryButton: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#007aff',
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 16,
    marginBottom: 12,
  },
  secondaryButtonText: { color: '#007aff', fontSize: 15, fontWeight: '600' },
  primaryButton: {
    backgroundColor: '#34c759',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  primaryButtonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  buttonDisabled: { opacity: 0.4 },
  hint: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
    marginTop: 10,
    fontStyle: 'italic',
  },
  cameraContainer: { flex: 1, backgroundColor: '#000' },
  camera: { flex: 1 },
  cameraOverlay: { flex: 1, justifyContent: 'space-between' },
  closeCamera: {
    margin: 16,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'flex-start',
  },
  closeCameraText: { color: '#fff', fontSize: 18 },
  captureRow: { alignItems: 'center', paddingBottom: 32 },
  captureButton: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 4,
    borderColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  captureInner: { width: 60, height: 60, borderRadius: 30, backgroundColor: '#fff' },
});
