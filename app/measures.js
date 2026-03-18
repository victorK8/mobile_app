// app/measures.js
import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  ActivityIndicator,
  Platform,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { Screen } from '../components/Screen';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import * as Location from 'expo-location';
import useBLE from '../hooks/useBLE';

const formatES = (value, decimals) =>
  new Intl.NumberFormat('es-ES', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Number(value ?? 0));

const toRadians = (deg) => (deg * Math.PI) / 180;

const latLonToUTM = (lat, lon) => {
  const a = 6378137.0;
  const f = 1 / 298.257223563;
  const k0 = 0.9996;
  const e = Math.sqrt(f * (2 - f));
  const e2 = e * e;
  const ep2 = e2 / (1 - e2);

  const zone = Math.floor((lon + 180) / 6) + 1;
  const lonOrigin = (zone - 1) * 6 - 180 + 3;
  const latRad = toRadians(lat);
  const lonRad = toRadians(lon);
  const lonOriginRad = toRadians(lonOrigin);

  const sinLat = Math.sin(latRad);
  const cosLat = Math.cos(latRad);
  const tanLat = Math.tan(latRad);

  const N = a / Math.sqrt(1 - e2 * sinLat * sinLat);
  const T = tanLat * tanLat;
  const C = ep2 * cosLat * cosLat;
  const A = cosLat * (lonRad - lonOriginRad);

  const M =
    a *
    ((1 - e2 / 4 - (3 * e2 * e2) / 64 - (5 * e2 * e2 * e2) / 256) * latRad -
      ((3 * e2) / 8 + (3 * e2 * e2) / 32 + (45 * e2 * e2 * e2) / 1024) *
      Math.sin(2 * latRad) +
      ((15 * e2 * e2) / 256 + (45 * e2 * e2 * e2) / 1024) *
      Math.sin(4 * latRad) -
      ((35 * e2 * e2 * e2) / 3072) * Math.sin(6 * latRad));

  const easting =
    k0 *
    N *
    (A +
      ((1 - T + C) * Math.pow(A, 3)) / 6 +
      ((5 - 18 * T + T * T + 72 * C - 58 * ep2) * Math.pow(A, 5)) / 120) +
    500000.0;

  let northing =
    k0 *
    (M +
      N *
      tanLat *
      ((A * A) / 2 +
        ((5 - T + 9 * C + 4 * C * C) * Math.pow(A, 4)) / 24 +
        ((61 - 58 * T + T * T + 600 * C - 330 * ep2) * Math.pow(A, 6)) /
        720));

  if (lat < 0) northing += 10000000.0;

  return {
    zone,
    hemisphere: lat >= 0 ? 'N' : 'S',
    easting,
    northing,
  };
};

const PhaseValues = ({ values = [], labels = [], decimals = 1 }) => {
  if (!values.length) return null;

  const rows = [];
  for (let i = 0; i < values.length; i += 2) {
    rows.push(values.slice(i, i + 2));
  }

  return (
    <View style={{ marginTop: 2, flexShrink: 1 }}>
      {rows.map((row, rowIdx) => (
        <View
          key={`phase-row-${rowIdx}`}
          style={{
            flexDirection: 'row',
            marginBottom: rowIdx === rows.length - 1 ? 0 : 1,
          }}
        >
          {row.map((val, colIdx) => (
            <View
              key={`phase-${rowIdx}-${colIdx}`}
              style={{
                flex: 1,
                minWidth: 0,
              }}
            >
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                }}
              >
                <Text
                  className="text-[11px] font-semibold text-enel-gray600"
                  style={{ marginRight: 2 }}
                >
                  {labels[rowIdx * 2 + colIdx] ?? `F${rowIdx * 2 + colIdx + 1}`}
                  :
                </Text>
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.65}
                  includeFontPadding={false}
                  allowFontScaling={false}
                  className="font-black text-enel-gray900"
                  style={{ fontSize: 26, lineHeight: 26, flexShrink: 1 }}
                >
                  {formatES(val ?? 0, decimals)}
                </Text>
              </View>
            </View>
          ))}
          {row.length === 1 ? <View style={{ flex: 1 }} /> : null}
        </View>
      ))}
    </View>
  );
};

const BatteryIndicator = ({ level = 0 }) => {
  const percentage = Math.min(100, Math.max(level ?? 0, 0));
  const bodyWidth = 34;
  const bodyHeight = 16;
  const borderWidth = 1.5;
  const padding = 2;
  const innerMaxWidth = bodyWidth - padding * 2 - borderWidth * 2;
  const innerMaxHeight = bodyHeight - padding * 2 - borderWidth * 2;
  const innerWidth = Math.max(0, (innerMaxWidth * percentage) / 100);
  const fillColor =
    percentage <= 15 ? '#ef4444' : percentage <= 40 ? '#f59e0b' : '#16a34a';

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <Text
        style={{
          marginRight: 6,
          fontSize: 12,
          fontWeight: '700',
          color: '#0f172a',
        }}
      >
        {percentage}%
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <View
          style={{
            width: bodyWidth,
            height: bodyHeight,
            borderWidth,
            borderColor: '#0f172a',
            borderRadius: 3,
            padding,
            overflow: 'hidden',
          }}
        >
          <View
            style={{
              width: innerWidth,
              height: innerMaxHeight,
              backgroundColor: fillColor,
              borderRadius: 2,
            }}
          />
        </View>
        <View
          style={{
            width: 4,
            height: bodyHeight / 2,
            marginLeft: 2,
            borderWidth: 1.5,
            borderColor: '#0f172a',
            borderTopRightRadius: 2,
            borderBottomRightRadius: 2,
          }}
        />
      </View>
    </View>
  );
};

export default function MeasuresScreen() {
  const { device: id, index, pwd, authSource } = useLocalSearchParams();
  const router = useRouter();
  const {
    readSizeAndListItems,
    writeAca,
    writeKeyHex,
    readDataCharacteristics,
    readBatteryCharacteristic,
  } = useBLE();

  const selectedIndex =
    index != null && Number.isFinite(Number(index)) ? Number(index) : null;
  const password = Array.isArray(pwd) ? pwd[0] : pwd;
  const source = Array.isArray(authSource) ? authSource[0] : authSource;

  const [loadingItems, setLoadingItems] = useState(true);
  const [items6B, setItems6B] = useState([]);
  const [data, setData] = useState(null);
  const [autoRefreshing, setAutoRefreshing] = useState(false);
  const [refreshCountdown, setRefreshCountdown] = useState(30);
  const [hasInitialRead, setHasInitialRead] = useState(false);
  const [initialReadDone, setInitialReadDone] = useState(false);
  const [authError, setAuthError] = useState('');
  const [batteryLevel, setBatteryLevel] = useState(null);
  const [locationStatus, setLocationStatus] = useState('unknown');
  const [location, setLocation] = useState(null);

  const readingLock = useRef(false);

  const batteryPercentage = data?.battery ?? batteryLevel ?? 0;
  const hasVoltsPhases =
    Array.isArray(data?.voltsPhases) && data?.voltsPhases.length === 3;
  const hasAmpsPhases =
    Array.isArray(data?.ampsPhases) && data?.ampsPhases.length === 3;

  const serialNumber = data?.serialNumber || '—';
  const fwVersion = data?.fwVersion || null;

  const locationCoords = location?.coords;
  const locationInfo =
    locationStatus === 'granted' &&
      locationCoords?.latitude != null &&
      locationCoords?.longitude != null
      ? {
        latitude: locationCoords.latitude,
        longitude: locationCoords.longitude,
        utm: latLonToUTM(locationCoords.latitude, locationCoords.longitude),
      }
      : null;

  const locationStatusText =
    locationStatus === 'denied'
      ? 'Sin permisos'
      : locationStatus === 'error'
        ? 'Ubicación no disponible'
        : '';
  const locationPending =
    locationStatus === 'unknown' ||
    (locationStatus === 'granted' && !locationInfo);

  const loadItems = async () => {
    if (!id) return;
    setLoadingItems(true);
    try {
      const { items } = await readSizeAndListItems(id);
      setItems6B(items || []);
    } finally {
      setLoadingItems(false);
    }
  };

  useEffect(() => {
    loadItems();
  }, [id]);

  useEffect(() => {
    let active = true;
    const readBattery = async () => {
      if (!id) return;
      const res = await readBatteryCharacteristic(id);
      if (active) setBatteryLevel(res);
    };

    readBattery();
    const interval = setInterval(readBattery, 30000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [id]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (!active) return;
        setLocationStatus(status);
        if (status === 'granted') {
          const pos = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
          });
          if (active) setLocation(pos);
        }
      } catch (e) {
        if (active) setLocationStatus('error');
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const refreshLocation = async () => {
    if (locationStatus !== 'granted') return;
    try {
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const prev = location?.coords;
      const next = pos?.coords;
      if (
        prev &&
        next &&
        Math.abs(prev.latitude - next.latitude) < 1e-6 &&
        Math.abs(prev.longitude - next.longitude) < 1e-6
      ) {
        return;
      }
      setLocation(pos);
    } catch (e) {
      // Keep last known location; ignore refresh errors.
    }
  };

  const isValidReading = (res) => {
    if (!res) return false;
    return res.timestamp && res.timestamp !== 0;
  };

  const performFullRead = async (idx, pwdValue) => {
    if (idx == null) return null;
    const item = items6B.find((i) => i.index === idx);
    if (!item) return null;

    try {
      await writeAca(id, item.bytes);
      await new Promise((r) => setTimeout(r, 150));
      await writeKeyHex(id, pwdValue);

      for (let i = 0; i < 20; i++) {
        const res = await readDataCharacteristics(id);
        if (isValidReading(res)) {
          return res;
        }
        await new Promise((r) => setTimeout(r, 1000));
      }

      return null;
    } catch (e) {
      console.log('❌ performFullRead error:', e);
      return null;
    }
  };

  const refreshData = async () => {
    if (readingLock.current) return;
    if (!password) return;
    readingLock.current = true;

    setAutoRefreshing(true);
    setAuthError('');
    refreshLocation();
    const res = await performFullRead(selectedIndex, password);
    if (res) {
      setData(res);
      setHasInitialRead(true);
    }
    setRefreshCountdown(30);
    setAutoRefreshing(false);
    readingLock.current = false;
  };

  useEffect(() => {
    if (selectedIndex == null || !password) return;
    if (!items6B.length) return;

    (async () => {
      if (readingLock.current) return;
      readingLock.current = true;
      setAuthError('');

      const res = await performFullRead(selectedIndex, password);
      if (res) {
        setData(res);
        setHasInitialRead(true);
      } else {
        setAuthError(
          source === 'csv'
            ? 'La contraseña importada desde el CSV no es correcta para este contador.'
            : 'No se han podido obtener las medidas. Revisa la contraseña del contador.',
        );
      }
      setInitialReadDone(true);

      readingLock.current = false;
    })();
  }, [selectedIndex, password, items6B.length]);

  useEffect(() => {
    if (selectedIndex == null) return;
    if (!hasInitialRead) return;

    const interval = setInterval(() => {
      setRefreshCountdown((prev) => {
        if (prev <= 1) {
          refreshData();
          return 30;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [selectedIndex, hasInitialRead]);

  const isDataLoading =
    autoRefreshing || readingLock.current || loadingItems || !initialReadDone;

  if (!id || selectedIndex == null || !password) {
    return (
      <Screen>
        <Stack.Screen
          options={{
            headerTitle: 'Medidas',
          }}
        />
        <View className="flex-1 items-center justify-center px-6">
          <Text className="text-base text-enel-gray900 text-center">
            Faltan datos para cargar las medidas del contador.
          </Text>
          <TouchableOpacity
            onPress={() => router.back()}
            className="mt-6 h-14 w-full items-center justify-center rounded-xl border border-black bg-enel-blue"
          >
            <Text className="text-white font-extrabold text-base">Volver</Text>
          </TouchableOpacity>
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <Stack.Screen
        options={{
          headerTitle: () => (
            <View>
              <Text className="text-xs font-extrabold text-enel-gray900">
                Serie: {serialNumber}
              </Text>
              {fwVersion ? (
                <Text className="mt-0.5 text-[10px] italic text-enel-gray400">
                  {fwVersion}
                </Text>
              ) : null}
            </View>
          ),
          headerRight: () => <BatteryIndicator level={batteryPercentage} />,
        }}
      />

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
      >
        <TouchableOpacity
          onPress={refreshData}
          className="mb-4 h-16 w-full rounded-xl border border-black bg-enel-blue items-center justify-center flex-row"
        >
          {autoRefreshing ? (
            <>
              <ActivityIndicator color="white" style={{ marginRight: 10 }} />
              <Text className="text-white font-extrabold text-base">
                Actualizando…
              </Text>
            </>
          ) : (
            <>
              <Text className="text-white font-extrabold text-base">
                Refrescar datos
              </Text>
              <Text className="text-white font-semibold text-base ml-3">
                ({refreshCountdown}s)
              </Text>
            </>
          )}
        </TouchableOpacity>

        {isDataLoading ? (
          <>
            <View className="flex-row items-start">
              <View style={{ flex: 1, marginRight: 8 }}>
                <Text
                  className="text-xs font-extrabold text-enel-gray700 uppercase"
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.85}
                  allowFontScaling={false}
                >
                  Última actualización
                </Text>
                <ActivityIndicator size="small" style={{ marginTop: 4 }} />
                <Text className="mt-2 text-xs text-enel-gray500">
                  Relé / Tamper
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text
                  className="text-xs font-extrabold text-enel-gray700 uppercase"
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.85}
                  allowFontScaling={false}
                >
                  Coordenadas
                </Text>
                {locationInfo ? (
                  <>
                    <Text
                      className="text-xs text-enel-gray900"
                      style={{
                        fontFamily: Platform.select({
                          ios: 'Menlo',
                          android: 'monospace',
                        }),
                      }}
                    >
                      {`Lat ${formatES(locationInfo.latitude, 6)}`}
                    </Text>
                    <Text
                      className="text-xs text-enel-gray900"
                      style={{
                        fontFamily: Platform.select({
                          ios: 'Menlo',
                          android: 'monospace',
                        }),
                      }}
                    >
                      {`Lon ${formatES(locationInfo.longitude, 6)}`}
                    </Text>
                    <Text
                      className="text-xs text-enel-gray900"
                      style={{
                        fontFamily: Platform.select({
                          ios: 'Menlo',
                          android: 'monospace',
                        }),
                      }}
                    >
                      {`UTM ${locationInfo.utm.zone}${locationInfo.utm.hemisphere} ${formatES(
                        locationInfo.utm.easting,
                        0,
                      )} ${formatES(locationInfo.utm.northing, 0)}`}
                    </Text>
                  </>
                ) : locationStatusText ? (
                  <Text
                    className="text-xs text-enel-gray900"
                    style={{
                      fontFamily: Platform.select({
                        ios: 'Menlo',
                        android: 'monospace',
                      }),
                      marginTop: 2,
                    }}
                  >
                    {locationStatusText}
                  </Text>
                ) : locationPending ? (
                  <ActivityIndicator size="small" style={{ marginTop: 4 }} />
                ) : null}
              </View>
            </View>

            <View className="flex-row justify-between mt-4">
              <View className="w-[48%]">
                <View className="mb-4 overflow-hidden rounded-xl border border-black bg-white min-h-[150px]">
                  <View className="h-2 bg-enel-blue" />
                  <View className="p-4 items-center justify-center flex-1">
                    <Text className="text-xs font-extrabold text-enel-gray700 uppercase">
                      Potencia (kW)
                    </Text>
                    <ActivityIndicator size="large" className="mt-4" />
                  </View>
                </View>

                <View className="mb-4 overflow-hidden rounded-xl border border-black bg-white min-h-[150px]">
                  <View className="h-2 bg-enel-blue" />
                  <View className="p-4 items-center justify-center flex-1">
                    <Text className="text-xs font-extrabold text-enel-gray700 uppercase">
                      Voltios
                    </Text>
                    <ActivityIndicator size="large" className="mt-4" />
                  </View>
                </View>

                <View className="mb-4 overflow-hidden rounded-xl border border-black bg-white min-h-[150px]">
                  <View className="h-2 bg-enel-blue" />
                  <View className="p-4 items-center justify-center flex-1">
                    <Text className="text-xs font-extrabold text-enel-gray700 uppercase">
                      Energía Importada
                    </Text>
                    <ActivityIndicator size="large" className="mt-4" />
                  </View>
                </View>
              </View>

              <View className="w-[48%]">
                <View className="mb-4 overflow-hidden rounded-xl border border-black bg-white min-h-[150px]">
                  <View className="h-2 bg-enel-blue" />
                  <View className="p-4 items-center justify-center flex-1">
                    <Text className="text-xs font-extrabold text-enel-gray700 uppercase">
                      Cos Phi
                    </Text>
                    <ActivityIndicator size="large" className="mt-4" />
                  </View>
                </View>

                <View className="mb-4 overflow-hidden rounded-xl border border-black bg-white min-h-[150px]">
                  <View className="h-2 bg-enel-blue" />
                  <View className="p-4 items-center justify-center flex-1">
                    <Text className="text-xs font-extrabold text-enel-gray700 uppercase">
                      Amperios
                    </Text>
                    <ActivityIndicator size="large" className="mt-4" />
                  </View>
                </View>

                <View className="mb-4 overflow-hidden rounded-xl border border-black bg-white min-h-[150px]">
                  <View className="h-2 bg-enel-blue" />
                  <View className="p-4 items-center justify-center flex-1">
                    <Text className="text-xs font-extrabold text-enel-gray700 uppercase">
                      Energía Exportada
                    </Text>
                    <ActivityIndicator size="large" className="mt-4" />
                  </View>
                </View>
              </View>
            </View>
          </>
        ) : data ? (
          <>
            <View className="flex-row items-start">
              <View style={{ flex: 1, marginRight: 8 }}>
                <Text
                  className="text-xs font-extrabold text-enel-gray700 uppercase"
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.85}
                  allowFontScaling={false}
                >
                  Última actualización
                </Text>
                <Text
                  className="text-xs text-enel-gray900"
                  style={{
                    fontFamily: Platform.select({
                      ios: 'Menlo',
                      android: 'monospace',
                    }),
                  }}
                >
                  {new Date(data.timestamp * 1000).toLocaleDateString()}
                </Text>
                <Text
                  className="text-xs text-enel-gray900"
                  style={{
                    fontFamily: Platform.select({
                      ios: 'Menlo',
                      android: 'monospace',
                    }),
                    marginTop: 2,
                  }}
                >
                  {new Date(data.timestamp * 1000).toLocaleTimeString()}
                </Text>
                <View style={{ marginTop: 1 }}>
                  {data.relayOn != null ? (
                    <Text
                      className="text-xs font-bold"
                      style={{ color: data.relayOn ? '#000000ff' : '#000000ff' }}
                    >
                      {`Relé ${data.relayOn ? 'abierto' : 'cerrado'}`}
                    </Text>
                  ) : null}
                  {data.tamperOn != null ? (
                    <Text
                      className="text-xs font-bold"
                      style={{ color: data.tamperOn ? '#000000ff' : '#000000ff' }}
                    >
                      {`Carcasa ${data.tamperOn ? 'quitada' : 'puesta'}`}
                    </Text>
                  ) : null}
                </View>
              </View>
              <View style={{ flex: 1 }}>
                <Text
                  className="text-xs font-extrabold text-enel-gray700 uppercase"
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.85}
                  allowFontScaling={false}
                >
                  Coordenadas
                </Text>
                {locationInfo ? (
                  <>
                    <Text
                      className="text-xs text-enel-gray900"
                      style={{
                        fontFamily: Platform.select({
                          ios: 'Menlo',
                          android: 'monospace',
                        }),
                      }}
                    >
                      {`Lat ${formatES(locationInfo.latitude, 6)}`}
                    </Text>
                    <Text
                      className="text-xs text-enel-gray900"
                      style={{
                        fontFamily: Platform.select({
                          ios: 'Menlo',
                          android: 'monospace',
                        }),
                      }}
                    >
                      {`Lon ${formatES(locationInfo.longitude, 6)}`}
                    </Text>
                    <Text
                      className="text-xs text-enel-gray900"
                      style={{
                        fontFamily: Platform.select({
                          ios: 'Menlo',
                          android: 'monospace',
                        }),
                      }}
                    >
                      {`UTM ${locationInfo.utm.zone}${locationInfo.utm.hemisphere} ${formatES(
                        locationInfo.utm.easting,
                        0,
                      )} ${formatES(locationInfo.utm.northing, 0)}`}
                    </Text>
                  </>
                ) : locationStatusText ? (
                  <Text
                    className="text-xs text-enel-gray900"
                    style={{
                      fontFamily: Platform.select({
                        ios: 'Menlo',
                        android: 'monospace',
                      }),
                      marginTop: 2,
                    }}
                  >
                    {locationStatusText}
                  </Text>
                ) : locationPending ? (
                  <ActivityIndicator size="small" style={{ marginTop: 4 }} />
                ) : null}
              </View>
            </View>

            <View className="flex-row justify-between mt-4">
              <View className="w-[48%]">
                <View className="mb-4 overflow-hidden rounded-xl border border-black bg-white min-h-[150px]">
                  <View className="h-2 bg-enel-blue" />
                  <View className="flex-1 p-4 justify-between">
                    <Text className="text-xs font-extrabold text-enel-gray700 uppercase">
                      Potencia (kW)
                    </Text>

                    <Text
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.5}
                      includeFontPadding={false}
                      allowFontScaling={false}
                      className="mt-1 font-black text-enel-gray900"
                      style={{ fontSize: 36, lineHeight: 36 }}
                    >
                      {formatES(data.watts, 3)}{' '}
                      <Text className="text-base">kW</Text>
                    </Text>

                    <Text className="text-[11px] text-enel-gray700 mt-1">
                      Potencia instantánea
                    </Text>
                  </View>
                </View>

                <View className="mb-4 overflow-hidden rounded-xl border border-black bg-white min-h-[150px]">
                  <View className="h-2 bg-enel-blue" />
                  <View className="flex-1 p-4 justify-between">
                    <Text className="text-xs font-extrabold text-enel-gray700 uppercase">
                      {hasVoltsPhases ? 'Voltios (V)' : 'Voltios'}
                    </Text>

                    {hasVoltsPhases ? (
                      <PhaseValues
                        values={data.voltsPhases}
                        labels={['Ur', 'Us', 'Ut']}
                        decimals={1}
                      />
                    ) : (
                      <Text
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.5}
                        includeFontPadding={false}
                        allowFontScaling={false}
                        className="mt-1 font-black text-enel-gray900"
                        style={{ fontSize: 36, lineHeight: 36 }}
                      >
                        {formatES(data.volts, 1)}{' '}
                        <Text className="text-base">V</Text>
                      </Text>
                    )}

                    <Text className="text-[11px] text-enel-gray700 mt-1">
                      Tensión
                    </Text>
                  </View>
                </View>

                <View className="mb-4 overflow-hidden rounded-xl border border-black bg-white min-h-[150px]">
                  <View className="h-2 bg-enel-blue" />
                  <View className="flex-1 p-4 justify-between">
                    <Text className="text-xs font-extrabold text-enel-gray700 uppercase">
                      kWh
                    </Text>

                    <Text
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.5}
                      includeFontPadding={false}
                      allowFontScaling={false}
                      className="mt-1 font-black text-enel-gray900"
                      style={{ fontSize: 36, lineHeight: 36 }}
                    >
                      {formatES(data.eimp / 1000, 2)}{' '}
                      <Text className="text-base">kWh</Text>
                    </Text>

                    <Text className="text-[11px] text-enel-gray700 mt-1">
                      Total energía activa importada
                    </Text>
                  </View>
                </View>
              </View>

              <View className="w-[48%]">
                <View className="mb-4 overflow-hidden rounded-xl border border-black bg-white min-h-[150px]">
                  <View className="h-2 bg-enel-blue" />
                  <View className="flex-1 p-4 justify-between">
                    <Text className="text-xs font-extrabold text-enel-gray700 uppercase">
                      Cos Phi
                    </Text>

                    <Text
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.5}
                      includeFontPadding={false}
                      allowFontScaling={false}
                      className="mt-1 font-black text-enel-gray900"
                      style={{ fontSize: 36, lineHeight: 36 }}
                    >
                      {formatES(data.cosphi, 2)}
                    </Text>

                    <Text className="text-[11px] text-enel-gray700 mt-1">
                      Cos(Phi)
                    </Text>
                  </View>
                </View>

                <View className="mb-4 overflow-hidden rounded-xl border border-black bg-white min-h-[150px]">
                  <View className="h-2 bg-enel-blue" />
                  <View className="flex-1 p-4 justify-between">
                    <Text className="text-xs font-extrabold text-enel-gray700 uppercase">
                      {hasAmpsPhases ? 'Amperios (A)' : 'Amperios'}
                    </Text>

                    {hasAmpsPhases ? (
                      <PhaseValues
                        values={data.ampsPhases}
                        labels={['Ir', 'Is', 'It']}
                        decimals={1}
                      />
                    ) : (
                      <Text
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.5}
                        includeFontPadding={false}
                        allowFontScaling={false}
                        className="mt-1 font-black text-enel-gray900"
                        style={{ fontSize: 36, lineHeight: 36 }}
                      >
                        {formatES(data.amps, 1)}{' '}
                        <Text className="text-base">A</Text>
                      </Text>
                    )}

                    <Text className="text-[11px] text-enel-gray700 mt-1">
                      Corriente instantánea
                    </Text>
                  </View>
                </View>

                <View className="mb-4 overflow-hidden rounded-xl border border-black bg-white min-h-[150px]">
                  <View className="h-2 bg-enel-blue" />
                  <View className="flex-1 p-4 justify-between">
                    <Text className="text-xs font-extrabold text-enel-gray700 uppercase">
                      kWh
                    </Text>

                    <Text
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.5}
                      includeFontPadding={false}
                      allowFontScaling={false}
                      className="mt-1 font-black text-enel-gray900"
                      style={{ fontSize: 36, lineHeight: 36 }}
                    >
                      {formatES(data.eexp / 1000, 2)}{' '}
                      <Text className="text-base">kWh</Text>
                    </Text>

                    <Text className="text-[11px] text-enel-gray700 mt-1">
                      Total energía activa exportada
                    </Text>
                  </View>
                </View>
              </View>
            </View>
          </>
        ) : (
          <View className="mt-8 items-center">
            <Text className="text-base text-enel-gray700 text-center">
              {authError || 'No se han podido obtener las medidas.'}
            </Text>
            <TouchableOpacity
              onPress={refreshData}
              className="mt-4 h-12 px-6 items-center justify-center rounded-xl border border-black bg-enel-blue"
            >
              <Text className="text-white font-extrabold text-base">
                Reintentar
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </Screen>
  );
}