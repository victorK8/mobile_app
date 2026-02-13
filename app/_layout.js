// app/_layout.js
import { Stack } from 'expo-router';
import { View, Image } from 'react-native';
import React from 'react';

function HeaderTitle() {
  return (
    <View className="flex-1 items-center justify-center bg-white">
      <Image
        source={require('../assets/Enel-logo.png')}
        style={{ width: 120, height: 120, resizeMode: 'contain', marginTop: 5 }}
      />
    </View>
  );
}

export default function Layout() {
  return (
    <Stack
      screenOptions={{
        title: '',
        headerTintColor: 'black',
        headerTitle: () => <HeaderTitle />,
        headerStyle: {
          backgroundColor: '#fff',
          // Android
          elevation: 0,
          // iOS
          shadowOpacity: 0,
          // Ambos (border bottom)
          borderBottomWidth: 0,
        },
        // iOS moderno
        headerShadowVisible: false,
        headerTitleStyle: { fontWeight: '800', letterSpacing: 0.2 },
      }}
    />
  );
}
