import React, { useEffect, useState, useCallback } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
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
      // Arranca el escaneo nada más abrir si se dieron permisos
      setScanning(true);
      scanForPeripherals();
      return () => {
        stopScan();
      };
    })();
  }, []);

  const onPressDevice = useCallback(
    (device) => {
      const name =
        device?.name ||
        device?.localName ||
        `Dispositivo ${device?.id?.slice?.(0, 6) || ''}`;

      router.push({
        pathname: '/[id]',
        params: { id: device.id, name },
      });
    },
    [router],
  );

  const renderDevice = ({ item }) => {
    const title =
      item?.name || item?.localName || `Dispositivo ${item?.id?.slice?.(0, 6)}`;
    return (
      <TouchableOpacity
        className="bg-white rounded-2xl p-4 mb-3 shadow-sm elevation-2"
        onPress={() => onPressDevice(item)}
      >
        <Text className="text-base font-semibold text-neutral-900">
          {title}
        </Text>
        <Text className="text-xs text-neutral-500 mt-1">{item.id}</Text>
      </TouchableOpacity>
    );
  };

  const handleToggleScan = () => {
    if (scanning) {
      stopScan();
      setScanning(false);
    } else {
      setScanning(true);
      scanForPeripherals();
    }
  };

  return (
    <Screen>
      <View
        className="flex-1 px-4"
        style={{ paddingBottom: insets.bottom || 12 }}
      >
        {permissionsDenied ? (
          <Text className="text-base text-center mt-6 text-neutral-900">
            No se recibieron los permisos necesarios para escanear dispositivos
          </Text>
        ) : (
          <>
            {scanning && (
              <View className="flex-row items-center gap-2 mb-3">
                <ActivityIndicator size="small" />
                <Text className="text-black text-base">
                  Buscando dispositivos…
                </Text>
              </View>
            )}

            <FlatList
              data={allDevices}
              keyExtractor={(d) => d.id}
              renderItem={renderDevice}
              contentContainerStyle={{
                paddingBottom: (insets.bottom || 12) + 64,
              }}
              ListEmptyComponent={
                !scanning ? (
                  <Text className="text-center text-neutral-600 mt-3">
                    Todavía no se han encontrado dispositivos.
                  </Text>
                ) : null
              }
            />

            <TouchableOpacity
              className={`h-12 rounded-xl items-center justify-center mt-2 ${
                scanning ? 'bg-red-500' : 'bg-green-500'
              }`}
              style={{ marginBottom: insets.bottom || 12 }}
              onPress={handleToggleScan}
            >
              <Text className="text-white font-bold">
                {scanning ? 'Parar de escanear' : 'Escanear de nuevo'}
              </Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    </Screen>
  );
}
