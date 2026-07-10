import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuth } from '../contexts/AuthContext';
import { ActivityIndicator, View } from 'react-native';

// Import Screens
import LoginScreen from '../screens/auth/LoginScreen';
import DashboardSiswa from '../screens/main/DashboardSiswa';
import DashboardGuru from '../screens/main/DashboardGuru';
import JadwalSiswa from '../screens/main/JadwalSiswa';
import SppListSiswa from '../screens/main/SppListSiswa';
import PaymentMethod from '../screens/main/PaymentMethod';
import PaymentDetail from '../screens/main/PaymentDetail';

const Stack = createNativeStackNavigator();

export default function AppNavigator() {
  const { currentUser, userRole, loading } = useAuth();

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#4f46e5" />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
        }}
      >
        {!currentUser ? (
          <Stack.Screen name="Login" component={LoginScreen} />
        ) : userRole?.toLowerCase() === 'guru' ? (
          <Stack.Screen name="DashboardGuru" component={DashboardGuru} />
        ) : (
          <>
            <Stack.Screen name="DashboardSiswa" component={DashboardSiswa} />
            <Stack.Screen 
              name="JadwalSiswa" 
              component={JadwalSiswa} 
              options={{ 
                headerShown: true, 
                title: 'Jadwal Lengkap',
                headerStyle: { backgroundColor: '#f8fafc' },
                headerShadowVisible: false,
                headerTitleStyle: { fontWeight: 'bold' }
              }} 
            />
            <Stack.Screen 
              name="SppListSiswa" 
              component={SppListSiswa} 
              options={{ 
                headerShown: true, 
                title: 'Tagihan SPP',
                headerStyle: { backgroundColor: '#f8fafc' },
                headerShadowVisible: false,
                headerTitleStyle: { fontWeight: 'bold' }
              }} 
            />
            <Stack.Screen 
              name="PaymentMethod" 
              component={PaymentMethod} 
              options={{ 
                headerShown: true, 
                title: 'Pilih Metode Bayar',
                headerStyle: { backgroundColor: '#f8fafc' },
                headerShadowVisible: false,
                headerTitleStyle: { fontWeight: 'bold' }
              }} 
            />
            <Stack.Screen 
              name="PaymentDetail" 
              component={PaymentDetail} 
              options={{ 
                headerShown: true, 
                title: 'Instruksi Pembayaran',
                headerStyle: { backgroundColor: '#f8fafc' },
                headerShadowVisible: false,
                headerTitleStyle: { fontWeight: 'bold' }
              }} 
            />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
