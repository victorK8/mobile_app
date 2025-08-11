// app/[device].js
import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { Screen } from '../components/Screen';
import { Stack, useLocalSearchParams } from 'expo-router';
import useBLE from '../hooks/useBLE';

export default function DeviceScreen() {
  const { device: id, name } = useLocalSearchParams();
  const { listCharacteristicsForDevice } = useBLE();

  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const s = await listCharacteristicsForDevice(id);
        if (mounted) setServices(s || []);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [id]);

  const renderChar = ({ item }) => (
    <View className="bg-white rounded-xl p-3 border border-neutral-200">
      {/* Valor (lo principal) */}
      {item.value ? (
        <Text
          selectable
          className="text-sm font-semibold text-neutral-900"
          // Mono real en RN si es HEX
          style={
            item.valueFormat === 'hex'
              ? {
                  fontFamily: Platform.select({
                    ios: 'Menlo',
                    android: 'monospace',
                    default: undefined,
                  }),
                }
              : undefined
          }
        >
          {item.value}
        </Text>
      ) : (
        <Text className="text-sm text-neutral-500">— sin valor —</Text>
      )}

      {/* Etiquetas pequeñas */}
      <View className="flex-row items-center gap-2 mt-1">
        {item.valueFormat === 'hex' ? (
          <Text className="text-[10px] text-emerald-600 font-semibold">
            HEX
          </Text>
        ) : item.valueFormat === 'text' ? (
          <Text className="text-[10px] text-emerald-600 font-semibold">
            TEXT
          </Text>
        ) : null}
        <Text className="text-[10px] text-neutral-400">{item.uuid}</Text>
      </View>
    </View>
  );

  const renderService = ({ item }) => (
    <View className="bg-white rounded-2xl p-4 shadow-sm elevation-2">
      <Text className="text-xs text-neutral-500 font-semibold">Servicio</Text>
      <Text className="text-sm text-neutral-900 mb-2">{item.serviceUUID}</Text>

      <FlatList
        data={item.characteristics}
        keyExtractor={(c) => c.uuid}
        renderItem={renderChar}
        scrollEnabled={false}
        contentContainerStyle={{ gap: 8 }}
      />
    </View>
  );

  return (
    <Screen>
      <Stack.Screen options={{ headerTitle: String(name || 'Dispositivo') }} />
      <View className="flex-1 p-4">
        {loading ? (
          <View className="flex-row items-center gap-2">
            <ActivityIndicator size="small" />
            <Text className="text-neutral-900">
              Leyendo servicios y características…
            </Text>
          </View>
        ) : services.length === 0 ? (
          <Text className="text-neutral-600">
            No se han encontrado características legibles (o no se pudieron
            leer).
          </Text>
        ) : (
          <FlatList
            data={services}
            keyExtractor={(s) => s.serviceUUID}
            renderItem={renderService}
            contentContainerStyle={{ gap: 12, paddingBottom: 16 }}
          />
        )}
      </View>
    </Screen>
  );
}
