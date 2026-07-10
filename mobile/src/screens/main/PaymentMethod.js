import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, SafeAreaView, StatusBar, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';

const PAYMENT_METHODS = [
  { id: 'qris', name: 'QRIS', type: 'E-Wallet / M-Banking', icon: 'qr-code-outline' },
  { id: 'bca_va', name: 'BCA Virtual Account', type: 'Bank Transfer', icon: 'business-outline' },
  { id: 'bni_va', name: 'BNI Virtual Account', type: 'Bank Transfer', icon: 'business-outline' },
  { id: 'mandiri_va', name: 'Mandiri Virtual Account', type: 'Bank Transfer', icon: 'business-outline' },
  { id: 'gopay', name: 'GoPay', type: 'E-Wallet', icon: 'wallet-outline' },
  { id: 'shopeepay', name: 'ShopeePay', type: 'E-Wallet', icon: 'wallet-outline' },
];

export default function PaymentMethod() {
  const navigation = useNavigation();
  const route = useRoute();
  const { bulan, nominal } = route.params || {};

  const handleSelectMethod = (method) => {
    navigation.navigate('PaymentDetail', {
      bulan,
      nominal,
      method: method.name,
      methodId: method.id
    });
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor="#f8fafc" />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        
        <View style={styles.headerInfo}>
          <Text style={styles.headerLabel}>Total Pembayaran</Text>
          <Text style={styles.headerAmount}>Rp {nominal ? nominal.toLocaleString('id-ID') : '250.000'}</Text>
          <Text style={styles.headerDesc}>Tagihan SPP Bulan {bulan}</Text>
        </View>

        <Text style={styles.sectionTitle}>Pilih Metode Pembayaran</Text>

        <View style={styles.methodsContainer}>
          {PAYMENT_METHODS.map((method) => (
            <TouchableOpacity 
              key={method.id} 
              style={styles.methodCard}
              onPress={() => handleSelectMethod(method)}
            >
              <View style={styles.methodIconContainer}>
                <Ionicons name={method.icon} size={24} color="#4f46e5" />
              </View>
              <View style={styles.methodInfo}>
                <Text style={styles.methodName}>{method.name}</Text>
                <Text style={styles.methodType}>{method.type}</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#cbd5e1" />
            </TouchableOpacity>
          ))}
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#f8fafc' },
  scrollContent: { padding: 20 },
  headerInfo: { backgroundColor: '#fff', padding: 24, borderRadius: 16, alignItems: 'center', marginBottom: 24, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2, borderWidth: 1, borderColor: '#f3f4f6' },
  headerLabel: { fontSize: 14, color: '#6b7280', marginBottom: 8 },
  headerAmount: { fontSize: 32, fontWeight: 'bold', color: '#1f2937', marginBottom: 4 },
  headerDesc: { fontSize: 14, color: '#4f46e5', fontWeight: '500' },
  sectionTitle: { fontSize: 16, fontWeight: 'bold', color: '#1f2937', marginBottom: 16 },
  methodsContainer: { backgroundColor: '#fff', borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: '#f3f4f6' },
  methodCard: { flexDirection: 'row', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: '#f3f4f6' },
  methodIconContainer: { width: 48, height: 48, borderRadius: 12, backgroundColor: '#eef2ff', justifyContent: 'center', alignItems: 'center', marginRight: 16 },
  methodInfo: { flex: 1 },
  methodName: { fontSize: 16, fontWeight: 'bold', color: '#374151', marginBottom: 2 },
  methodType: { fontSize: 12, color: '#9ca3af' }
});
