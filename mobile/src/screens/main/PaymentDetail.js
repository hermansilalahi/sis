import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, SafeAreaView, StatusBar, ActivityIndicator, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../../config/firebase';
import { useAuth } from '../../contexts/AuthContext';

export default function PaymentDetail() {
  const navigation = useNavigation();
  const route = useRoute();
  const { userData } = useAuth();
  const { bulan, nominal, method, methodId } = route.params || {};
  
  const [isSimulating, setIsSimulating] = useState(false);

  // Generate dummy VA or QR reference
  const refNumber = methodId === 'qris' 
    ? 'QR-SIM-' + Math.floor(Math.random() * 1000000)
    : '8077' + Math.floor(Math.random() * 1000000000);

  const handleSimulateSuccess = async () => {
    if (!userData?.id || !bulan) return;
    
    setIsSimulating(true);
    try {
      const docId = `${userData.id}_2026_${bulan}`;
      const docRef = doc(db, 'tagihan_spp', docId);
      
      await setDoc(docRef, {
        siswa_id: userData.id,
        bulan: bulan,
        tahun: '2026',
        nominal: nominal || 250000,
        status: 'Lunas',
        metode_pembayaran: method,
        waktu_lunas: serverTimestamp(),
        order_id: `SIM-MOB-${Math.floor(Math.random()*10000)}`
      });

      Alert.alert(
        "Pembayaran Berhasil!",
        `Simulasi pembayaran SPP bulan ${bulan} menggunakan ${method} berhasil diproses.`,
        [
          { text: "OK", onPress: () => navigation.navigate('SppListSiswa') }
        ]
      );
    } catch (error) {
      console.error(error);
      Alert.alert("Error", "Gagal memproses simulasi pembayaran.");
    } finally {
      setIsSimulating(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor="#f8fafc" />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Selesaikan Pembayaran</Text>
          
          <View style={styles.methodBadge}>
            <Ionicons name={methodId === 'qris' ? 'qr-code' : 'card'} size={20} color="#4f46e5" />
            <Text style={styles.methodBadgeText}>{method}</Text>
          </View>

          <View style={styles.divider} />

          <Text style={styles.label}>Nomor Referensi / VA</Text>
          <View style={styles.refBox}>
            <Text style={styles.refText}>{refNumber}</Text>
            <TouchableOpacity>
              <Ionicons name="copy-outline" size={20} color="#6b7280" />
            </TouchableOpacity>
          </View>

          <Text style={styles.label}>Total Pembayaran</Text>
          <Text style={styles.amountText}>Rp {nominal ? nominal.toLocaleString('id-ID') : '250.000'}</Text>
        </View>

        <View style={styles.instructionsCard}>
          <Text style={styles.instructionsTitle}>Cara Pembayaran (Simulasi)</Text>
          <View style={styles.instructionItem}>
            <Text style={styles.instructionStep}>1.</Text>
            <Text style={styles.instructionText}>Buka aplikasi M-Banking atau E-Wallet Anda.</Text>
          </View>
          <View style={styles.instructionItem}>
            <Text style={styles.instructionStep}>2.</Text>
            <Text style={styles.instructionText}>Pilih menu Transfer / Bayar / Scan QR.</Text>
          </View>
          <View style={styles.instructionItem}>
            <Text style={styles.instructionStep}>3.</Text>
            <Text style={styles.instructionText}>Masukkan nomor Virtual Account atau Scan QR Code di atas.</Text>
          </View>
          <View style={styles.instructionItem}>
            <Text style={styles.instructionStep}>4.</Text>
            <Text style={styles.instructionText}>Pastikan nominal sesuai dan konfirmasi pembayaran.</Text>
          </View>
        </View>

        <TouchableOpacity 
          style={[styles.simulateBtn, isSimulating && styles.simulateBtnDisabled]}
          onPress={handleSimulateSuccess}
          disabled={isSimulating}
        >
          {isSimulating ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <>
              <Text style={styles.simulateBtnText}>Simulasikan Pembayaran Berhasil</Text>
              <Ionicons name="checkmark-circle" size={20} color="#fff" />
            </>
          )}
        </TouchableOpacity>
        
        <Text style={styles.devNote}>*Tombol di atas hanya untuk keperluan testing / demo.</Text>

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#f8fafc' },
  scrollContent: { padding: 20 },
  card: { backgroundColor: '#fff', padding: 24, borderRadius: 16, marginBottom: 20, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2, borderWidth: 1, borderColor: '#f3f4f6' },
  cardTitle: { fontSize: 18, fontWeight: 'bold', color: '#1f2937', marginBottom: 16, textAlign: 'center' },
  methodBadge: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#eef2ff', paddingVertical: 8, paddingHorizontal: 16, borderRadius: 20, alignSelf: 'center', gap: 8 },
  methodBadgeText: { color: '#4f46e5', fontWeight: 'bold', fontSize: 14 },
  divider: { height: 1, backgroundColor: '#f3f4f6', marginVertical: 20 },
  label: { fontSize: 12, color: '#6b7280', marginBottom: 8 },
  refBox: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#f8fafc', padding: 16, borderRadius: 12, marginBottom: 20, borderWidth: 1, borderColor: '#e2e8f0' },
  refText: { fontSize: 18, fontWeight: 'bold', color: '#1f2937', letterSpacing: 1 },
  amountText: { fontSize: 28, fontWeight: 'bold', color: '#f97316' },
  instructionsCard: { backgroundColor: '#fff', padding: 20, borderRadius: 16, marginBottom: 24, borderWidth: 1, borderColor: '#f3f4f6' },
  instructionsTitle: { fontSize: 16, fontWeight: 'bold', color: '#374151', marginBottom: 16 },
  instructionItem: { flexDirection: 'row', marginBottom: 12, paddingRight: 16 },
  instructionStep: { width: 24, fontSize: 14, fontWeight: 'bold', color: '#4f46e5' },
  instructionText: { flex: 1, fontSize: 14, color: '#4b5563', lineHeight: 20 },
  simulateBtn: { backgroundColor: '#10b981', flexDirection: 'row', justifyContent: 'center', alignItems: 'center', paddingVertical: 16, borderRadius: 16, gap: 8, shadowColor: '#10b981', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 4 },
  simulateBtnDisabled: { opacity: 0.7 },
  simulateBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  devNote: { textAlign: 'center', fontSize: 12, color: '#9ca3af', marginTop: 16 }
});
