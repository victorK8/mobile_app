// app/index.js
import React, { useEffect, useState, useCallback } from 'react';
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';
import { Screen } from '../components/Screen';
import useBLE from '../hooks/useBLE';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function Main() {
  const { allDevices, requestPermissions, scanForPeripherals, stopScan } =
    useBLE();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [permissionsDenied, setPermissionsDenied] = useState(false);
  const [scanning, setScanning] = useState(false);


  useEffect(() => {
    (async () => {
      const granted = await requestPermissions();
      if (!granted) {
        setPermissionsDenied(true);
        return;
      }

      setPermissionsDenied(false);
      setScanning(true);

      // Encontrar solo 1
      scanForPeripherals(() => setScanning(false));

      return () => stopScan();
    })();
  }, []);

  const onPressDevice = (device) => {
    const name =
      device?.name ||
      device?.localName ||
      `Dispositivo ${device?.id?.slice?.(0, 6)}`;
    router.push({
      pathname: '/[device]',
      params: { device: device.id, name },
    });
  };

  const handleToggleScan = () => {
    if (scanning) {
      stopScan();
      setScanning(false);
    } else {
      setScanning(true);
      scanForPeripherals(() => setScanning(false));
    }
  };

  const foundDevice = allDevices[0] || null;

  return (
    <Screen>
      <View
        className="flex-1 px-4"
        style={{ paddingBottom: insets.bottom || 12 }}
      >
        {permissionsDenied ? (
          <Text className="mt-6 text-center text-base text-neutral-900">
            No se recibieron los permisos necesarios para escanear dispositivos
          </Text>
        ) : (
          <>
            {/* Indicador de escaneo */}
            {scanning && (
              <View className="mb-4 flex-row items-center gap-2">
                <ActivityIndicator size="small" />
                <Text className="text-base text-black">
                  Buscando dispositivo…
                </Text>
              </View>
            )}

            {/* Tarjeta única del dispositivo */}
            {foundDevice ? (
              <TouchableOpacity
                onPress={() => onPressDevice(foundDevice)}
                activeOpacity={0.9}
                className="h-24 mb-10 rounded-2xl border-2 border-enel-blue bg-enel-gray50 p-4 shadow-soft"
                style={{
                  marginTop: 80, // << lo baja un poco más
                }}
              >
                <Text className="text-base font-extrabold text-enel-gray900">
                  {foundDevice.name || foundDevice.localName}
                </Text>
                <Text selectable className="mt-1 text-[11px] text-enel-gray700">
                  {foundDevice.id}
                </Text>
              </TouchableOpacity>
            ) : !scanning ? (
              <Text className="mt-6 text-center text-neutral-600">
                No se ha encontrado ningún dispositivo.
              </Text>
            ) : null}

            {/* Botón grande inferior */}
            <TouchableOpacity
              activeOpacity={0.85}
              className={`h-32 items-center justify-center rounded-xl border border-black ${
                scanning ? 'bg-enel-red' : 'bg-enel-green'
              }`}
              style={{
                marginTop: 40,
                marginBottom: insets.bottom || 12,
                shadowColor: 'transparent',
                elevation: 0,
              }}
              onPress={handleToggleScan}
            >
              <Text className="text-lg font-extrabold tracking-[0.3px] text-white">
                {scanning ? 'Parar de escanear' : 'Escanear de nuevo'}
              </Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    </Screen>
  );
}
