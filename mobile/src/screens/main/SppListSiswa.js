import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, SafeAreaView, StatusBar, Alert } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { collection, query, where, getDocs, onSnapshot, doc, getDoc } from 'firebase/firestore';
import { db } from '../../config/firebase';
import { useAuth } from '../../contexts/AuthContext';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';

const BULAN_LIST = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

export default function SppListSiswa() {
  const { userData, currentUser } = useAuth();
  const navigation = useNavigation();
  const [sppData, setSppData] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const [sppNominal, setSppNominal] = useState(250000);

  useEffect(() => {
    if (!userData?.id) return;
    
    let unsubTagihan = () => {};
    let unsubPengaturan = () => {};
    
    const setup = async () => {
      setIsLoading(true);
      
      // Fetch dynamic nominal in realtime
      if (userData?.kelas_id) {
        try {
          const kelasDoc = await getDoc(doc(db, 'kelas', userData.kelas_id));
          if (kelasDoc.exists() && kelasDoc.data().tahun_ajaran) {
            const ta = kelasDoc.data().tahun_ajaran;
            const settingId = ta.replace('/', '_');
            
            unsubPengaturan = onSnapshot(doc(db, 'pengaturan_spp', settingId), (docSnap) => {
              if (docSnap.exists() && docSnap.data().nominal) {
                setSppNominal(docSnap.data().nominal);
              }
            });
          }
        } catch (e) {
          console.error("Error fetching SPP nominal:", e);
        }
      }

      const q = query(collection(db, 'tagihan_spp'), where('siswa_id', '==', userData.id), where('tahun', '==', '2026'));
      
      unsubTagihan = onSnapshot(q, (snap) => {
        const list = [];
        snap.forEach(d => list.push({ id: d.id, ...d.data() }));
        setSppData(list);
        setIsLoading(false);
      }, (error) => {
        console.error(error);
        setIsLoading(false);
      });
    };

    setup();
    return () => {
      unsubTagihan();
      unsubPengaturan();
    };
  }, [userData]);

  const handlePayReal = async (bulan, nominal) => {
    try {
      setIsLoading(true);
      const response = await fetch('http://10.127.51.233:3000/api/charge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          siswa_id: userData.id,
          bulan: bulan,
          nominal: nominal,
          nama_siswa: userData.nama_user,
          email_siswa: currentUser?.email || `${userData.id}@student.sekolah.com`,
          no_hp: userData.no_hp || '',
          alamat: userData.alamat || ''
        })
      });
      
      const resData = await response.json();
      
      if (resData.redirect_url) {
        // Buka WebView Midtrans
        await WebBrowser.openBrowserAsync(resData.redirect_url);
        // Karena pakai onSnapshot, data akan otomatis terefresh jika webhook memproses pembayaran

      } else {
        Alert.alert('Gagal', 'Gagal mendapatkan link pembayaran: ' + (resData.error || 'Unknown Error'));
      }
    } catch (e) {
      Alert.alert('Error Koneksi', 'Pastikan komputer dan HP Anda dalam 1 jaringan WiFi yang sama, dan Backend Node.js menyala. Error: ' + e.message);
    } finally {
      setIsLoading(false);
    }
  };


  if (isLoading && sppData.length === 0) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#4f46e5" />
        <Text style={styles.loadingText}>Memuat data tagihan...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor="#f8fafc" />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        
        <View style={styles.summaryCard}>
          <Text style={styles.summaryTitle}>Tahun Ajaran</Text>
          <Text style={styles.summaryYear}>2026</Text>
          <Text style={styles.summarySubtitle}>Tagihan per bulan: Rp 250.000</Text>
        </View>

        <View style={styles.listContainer}>
          {BULAN_LIST.map((bulan, index) => {
            const currentMonthIndex = new Date().getMonth();
            const isFuture = index > currentMonthIndex;
            const tagihan = sppData.find(s => s.bulan === bulan);
            const isLunas = tagihan?.status === 'Lunas';

            return (
              <View key={bulan} style={[styles.itemCard, isLunas ? styles.itemCardLunas : null]}>
                <View style={styles.itemHeader}>
                  <Text style={styles.monthText}>{bulan}</Text>
                  {isLunas ? (
                    <View style={styles.badgeLunas}>
                      <Ionicons name="checkmark-circle" size={14} color="#10b981" />
                      <Text style={styles.badgeLunasText}>Lunas</Text>
                    </View>
                  ) : isFuture ? (
                    <View style={[styles.badgeBelum, { backgroundColor: '#f3f4f6' }]}>
                      <Text style={[styles.badgeBelumText, { color: '#6b7280' }]}>Terkunci</Text>
                    </View>
                  ) : (
                    <View style={styles.badgeBelum}>
                      <Text style={styles.badgeBelumText}>Belum Bayar</Text>
                    </View>
                  )}
                </View>
                
                <View style={styles.itemBody}>
                  <Text style={styles.nominalText}>Rp {sppNominal.toLocaleString('id-ID')}</Text>
                  <Text style={styles.dueDate}>Jatuh tempo: 10 {bulan} 2026</Text>
                </View>

                {isLunas ? (
                  <View style={styles.lunasInfo}>
                    <Text style={styles.lunasInfoText}>Metode: {tagihan.metode_pembayaran || '-'}</Text>
                  </View>
                ) : isFuture ? (
                  <View style={[styles.payButton, { backgroundColor: '#e5e7eb' }]}>
                    <Text style={[styles.payButtonText, { color: '#9ca3af' }]}>Belum Jatuh Tempo</Text>
                  </View>
                ) : (
                  <TouchableOpacity 
                    style={styles.payButton}
                    onPress={() => handlePayReal(bulan, sppNominal)}
                  >
                    <Text style={styles.payButtonText}>Bayar Sekarang</Text>
                    <Ionicons name="arrow-forward" size={16} color="#fff" />
                  </TouchableOpacity>
                )}
              </View>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#f8fafc' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { marginTop: 12, color: '#6b7280' },
  scrollContent: { padding: 20 },
  summaryCard: { backgroundColor: '#4f46e5', padding: 20, borderRadius: 16, marginBottom: 24 },
  summaryTitle: { color: '#e0e7ff', fontSize: 14 },
  summaryYear: { color: '#ffffff', fontSize: 28, fontWeight: 'bold', marginVertical: 4 },
  summarySubtitle: { color: '#e0e7ff', fontSize: 14 },
  listContainer: { paddingBottom: 40 },
  itemCard: { backgroundColor: '#fff', borderRadius: 16, padding: 16, marginBottom: 16, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2, borderWidth: 1, borderColor: '#f3f4f6' },
  itemCardLunas: { borderColor: '#d1fae5', backgroundColor: '#fcfdfd' },
  itemHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  monthText: { fontSize: 16, fontWeight: 'bold', color: '#1f2937' },
  badgeLunas: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#d1fae5', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12, gap: 4 },
  badgeLunasText: { color: '#10b981', fontSize: 12, fontWeight: 'bold' },
  badgeBelum: { backgroundColor: '#fee2e2', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
  badgeBelumText: { color: '#ef4444', fontSize: 12, fontWeight: 'bold' },
  itemBody: { marginBottom: 16 },
  nominalText: { fontSize: 18, fontWeight: 'bold', color: '#1f2937' },
  dueDate: { fontSize: 12, color: '#6b7280', marginTop: 4 },
  lunasInfo: { borderTopWidth: 1, borderTopColor: '#f3f4f6', paddingTop: 12 },
  lunasInfoText: { fontSize: 12, color: '#6b7280' },
  payButton: { backgroundColor: '#f97316', flexDirection: 'row', justifyContent: 'center', alignItems: 'center', paddingVertical: 12, borderRadius: 12, gap: 8 },
  payButtonText: { color: '#fff', fontWeight: 'bold', fontSize: 14 }
});
