/* eslint-disable no-bitwise */
import { useState } from 'react';
import { PermissionsAndroid, Platform } from 'react-native';
import * as ExpoDevice from 'expo-device';
import base64 from 'react-native-base64';
import { BleManager } from 'react-native-ble-plx';

const bleManager = new BleManager();

// AUTENTICACION // FALTA DETERMINAR SI LO INTRODUCE EL USUARIO O ES HARDCODEADO
//  Y EN QUE PARTE DEL FLUJO SE HACE
const SCA_HARDCODEADO = 'yyyyyyyyyyyy'; // El SCA que nos pasara VICTOR
const KEY_HARDCODEADA = 'xxxxxxxxxxxx'; // La key que nos pasara VICTOR

// --- utilidades para decidir si mostrar texto o HEX ---
const isPrintableAscii = (s) => {
  if (!s || typeof s !== 'string') return false;
  for (let i = 0; i < s.length; i++) {
    const code = s.charCodeAt(i);
    // tabs/newlines permitidos + ASCII visible 0x20-0x7E
    if (
      !(code === 9 || code === 10 || code === 13 || (code >= 32 && code <= 126))
    ) {
      return false;
    }
  }
  return true;
};

const toHexFromBinaryString = (s) => {
  if (!s) return '';
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const h = s.charCodeAt(i).toString(16).padStart(2, '0').toUpperCase();
    out += (i ? ' ' : '') + h;
  }
  return out;
};

function useBLE() {
  const [allDevices, setAllDevices] = useState([]);
  const [connectedDevice, setConnectedDevice] = useState(null);

  // ------------------------------PERMISOS ANDROID E IOS------------------------------
  const requestAndroid31Permissions = async () => {
    const bluetoothScanPermission = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
      {
        title: 'Permiso de localización',
        message: 'Se requiere permiso de localización',
        buttonPositive: 'OK',
      },
    );
    const bluetoothConnectPermission = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
      {
        title: 'Permiso de localización',
        message: 'Se requiere permiso de localización',
        buttonPositive: 'OK',
      },
    );
    const fineLocationPermission = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
      {
        title: 'Permiso de localización',
        message: 'Se requiere permiso de localización',
        buttonPositive: 'OK',
      },
    );

    return (
      bluetoothScanPermission === 'granted' &&
      bluetoothConnectPermission === 'granted' &&
      fineLocationPermission === 'granted'
    );
  };

  const requestPermissions = async () => {
    if (Platform.OS === 'android') {
      if ((ExpoDevice.platformApiLevel ?? -1) < 31) {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
          {
            title: 'Permiso de localización',
            message: 'Se requiere permiso de localización',
            buttonPositive: 'OK',
          },
        );
        return granted === PermissionsAndroid.RESULTS.GRANTED;
      } else {
        return await requestAndroid31Permissions();
      }
    } else {
      return true;
    }
  };

  // ------------------------------ESCANEO DE DISPOSITIVOS------------------------------
  const isDuplicateDevice = (devices, nextDevice) =>
    devices.findIndex((d) => nextDevice.id === d.id) > -1;

  const scanForPeripherals = () =>
    bleManager.startDeviceScan(null, null, (error, device) => {
      if (error) {
        console.log(error);
        return;
      }
      if (device) {
        setAllDevices((prev) => {
          if (!isDuplicateDevice(prev, device)) {
            return [...prev, device];
          }
          return prev;
        });
      }
    });

  const stopScan = () => {
    try {
      bleManager.stopDeviceScan();
    } catch {}
  };

  // ------------------------------CONEXIÓN A DISPOSITIVO------------------------------
  const connectToDevice = async (deviceId) => {
    const deviceConnection = await bleManager.connectToDevice(deviceId);
    setConnectedDevice(deviceConnection);
    await deviceConnection.discoverAllServicesAndCharacteristics();
    return deviceConnection;
  };

  // CHATGPT AUTEANTICACION -- NO VA A FUNCIONAR -- SERA DONDE SE META EL SCA Y KEY HARDCODEADAS
  // const writeAuthKey = async (device) => { ... }

  // --- LECTURA: obtener servicios y características con READ y leer su valor ---
  // *** Ajustado: ahora filtramos por las que tienen READ ***
  const listCharacteristicsForDevice = async (deviceId) => {
    try {
      const device = await connectToDevice(deviceId);

      // Paso de SCA y KEY??
      // await writeAuthKey(device);

      // Leer servicios
      const services = await device.services();
      const all = [];
      // Leer caracteristicas
      for (const service of services) {
        const chars = await service.characteristics();

        // Filtro por las caracteristicas de LECTURA
        const readableChars = chars.filter((c) => c.isReadable);

        // Leer su valor si es posible -- habra que filtrar por las que diga VICTOR
        const withValues = [];
        for (const c of readableChars) {
          let valueText = null;
          let valueFormat = null; // 'text' | 'hex' | null
          try {
            const read = await device.readCharacteristicForService(
              service.uuid,
              c.uuid,
            );
            // Traducir el base64
            const decoded = read?.value ? base64.decode(read.value) : null;

            if (decoded == null || decoded === '') {
              valueText = null;
              valueFormat = null;
            } else if (isPrintableAscii(decoded)) {
              valueText = decoded;
              valueFormat = 'text';
            } else {
              valueText = toHexFromBinaryString(decoded);
              valueFormat = 'hex';
            }
          } catch (e) {
            // Null si no se puede leer
            valueText = null;
            valueFormat = null;
          }

          withValues.push({
            uuid: c.uuid,
            value: valueText, // Valor a mostrar o nulo
            valueFormat, // 'text' o 'hex' para la UI
            isWritableWithResponse: c.isWritableWithResponse,
            isWritableWithoutResponse: c.isWritableWithoutResponse,
            isReadable: c.isReadable,
            isNotifiable: c.isNotifiable,
          });
        }

        if (withValues.length > 0) {
          all.push({
            serviceUUID: service.uuid,
            characteristics: withValues,
          });
        }
      }

      return all;
    } catch (error) {
      console.log('Error listando características:', error);
      return [];
    }
  };

  return {
    allDevices,
    connectedDevice,
    requestPermissions,
    scanForPeripherals,
    stopScan,
    connectToDevice,
    listCharacteristicsForDevice,
  };
}

export default useBLE;
