import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View } from 'react-native';

export default function App() {
  return (
    <View style={styles.container}>
      <Text style={styles.eyebrow}>NOIR-WOLVEX</Text>
      <Text style={styles.title}>The next-generation platform.</Text>
      <Text style={styles.subtitle}>React Native foundation initialized for Android and iPhone.</Text>
      <StatusBar style="light" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#050505', justifyContent: 'center', padding: 28 },
  eyebrow: { color: '#9a9a9a', letterSpacing: 4, marginBottom: 14 },
  title: { color: '#fff', fontSize: 40, fontWeight: '800', lineHeight: 44, marginBottom: 18 },
  subtitle: { color: '#9a9a9a', fontSize: 17, lineHeight: 26 },
});
