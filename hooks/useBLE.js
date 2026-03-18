/* eslint-disable no-bitwise */
import { useRef, useState } from 'react';
import { PermissionsAndroid, Platform } from 'react-native';
import * as ExpoDevice from 'expo-device';
import base64 from 'react-native-base64';
import { BleManager } from 'react-native-ble-plx';

const bleManager = new BleManager();

// --- UUIDS ---
const fmt128 = (u) => {
  const hex = String(u).replace(/-/g, '').toLowerCase();
  if (hex.length !== 32) return String(u).toLowerCase();
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(
    16,
    20,
  )}-${hex.slice(20)}`;
};

const SERVICE_UUID = fmt128('00000000cc7a482a984a7f2ed5b3e58f');
const AMPS_UUID = fmt128('000000018e2245419d4c21edae82ed19');
const WATTS_UUID = fmt128('000000028e2245419d4c21edae82ed19');
const VOLTS_UUID = fmt128('0000000a8e2245419d4c21edae82ed19');
const VOLTS_PHASE2_UUID = fmt128('0000000e8e2245419d4c21edae82ed19');
const VOLTS_PHASE3_UUID = fmt128('000000108e2245419d4c21edae82ed19');
const COSPHI_UUID = fmt128('0000000b8e2245419d4c21edae82ed19');
const EIMP_UUID = fmt128('0000000c8e2245419d4c21edae82ed19');
const EEXP_UUID = fmt128('0000000d8e2245419d4c21edae82ed19');
const TIMESTAMP_UUID = fmt128('000000078e2245419d4c21edae82ed19');
const BATTERY_UUID = fmt128('000000088e2245419d4c21edae82ed19');
const ACA_UUID = fmt128('000000038e2245419d4c21edae82ed19');
const KEY_UUID = fmt128('000000048e2245419d4c21edae82ed19');
const LENGTH_UUID = fmt128('000000058e2245419d4c21edae82ed19');
const LIST_UUID = fmt128('000000068e2245419d4c21edae82ed19');
const AMPS_PHASE2_UUID = fmt128('0000000f8e2245419d4c21edae82ed19');
const AMPS_PHASE3_UUID = fmt128('000000118e2245419d4c21edae82ed19');
const TRIPHASE_UUID = fmt128('000000128e2245419d4c21edae82ed19');
const WATTS_NEG_UUID = fmt128('000000138e2245419d4c21edae82ed19');
const SERIAL_UUID = fmt128('000000148e2245419d4c21edae82ed19');
const FW_UUID = fmt128('000000158e2245419d4c21edae82ed19');
const RELAY_UUID = fmt128('000000168e2245419d4c21edae82ed19');
const TAMPER_UUID = fmt128('000000178e2245419d4c21edae82ed19');

// --- utils ---
const b64ToBytes = (b64) => {
  const bin = base64.decode(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i) & 0xff;
  return out;
};
const u16 = (bytes) => {
  if (!bytes || bytes.length < 2) return 0;
  return (bytes[0] << 8) | bytes[1]; // BIG-ENDIAN
};

const u32 = (bytes) => {
  if (!bytes || bytes.length < 4) return 0;
  return (
    ((bytes[0] << 24) | (bytes[1] << 16) | (bytes[2] << 8) | bytes[3]) >>> 0
  );
};
// s16:
// Lee el valor como signed 16-bit usando complemento a dos.
// Si el bit más alto (0x8000) está encendido, el valor real es value - 0x10000.
// Amperios usan s16(...) / 10 en las tres fases.
// Cosphi usa s16(...) / 100.
const s16 = (bytes) => {
  const value = u16(bytes);
  return value & 0x8000 ? value - 0x10000 : value;
};

const bytesToHex = (u8) =>
  Array.from(u8)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join(' ')
    .toUpperCase();

const bytesToAscii = (u8) => {
  if (!u8) return '';
  let out = '';
  for (const b of u8) {
    if (b === 0) continue;
    out += b >= 32 && b <= 126 ? String.fromCharCode(b) : '?';
  }
  return out.trim();
};

const bytesToFlag = (u8) => {
  if (!u8?.length) return null;

  const first = u8[0];
  if (first === 0 || first === 1) return first === 1;

  const ascii = bytesToAscii(u8);
  if (ascii === '0') return false;
  if (ascii === '1') return true;

  return null;
};

const asciiToBytes = (str) =>
  new Uint8Array(Array.from(str).map((ch) => ch.charCodeAt(0) & 0xff));

const bytesToB64 = (u8) => {
  let bin = '';
  for (let i = 0; i < u8.length; i++) bin += String.fromCharCode(u8[i]);
  return base64.encode(bin);
};

// Manual override using raw bytes to simulate device reads.
// Values are BIG-ENDIAN. Use null to simulate a read failure.
const MOCK_BLE = {
  enabled: false,
  triphase: new Uint8Array([0x01]), // 0x01 => trifasica, 0x00 => monofasica
  amps: new Uint8Array([0xff, 0xad]), // 0xFFAD => -8.3A (s16 / 10)
  ampsPhase2: new Uint8Array([0xff, 0xbc]), // 0xFFBC => -6.8A (s16 / 10)
  ampsPhase3: new Uint8Array([0x00, 0x3d]), // 0x003D => 6.1A (s16 / 10)
  volts: new Uint8Array([0x09, 0x01]), // 0x0901 => 230.5V (u16 / 10)
  voltsPhase2: new Uint8Array([0x08, 0xfa]), // 0x08FA => 229.8V
  voltsPhase3: new Uint8Array([0x09, 0x07]), // 0x0907 => 231.1V
  cosphi: new Uint8Array([0xff, 0xaa]), // 0xFFAA => -0.86 (s16 / 100)
  watts: new Uint8Array([0x05, 0xfc]), // 0x05FC => 153.2W (u16 / 10)
  wattsNeg: new Uint8Array([0x06, 0x40]), // 0x0640 => 160.0W (u16 / 10)
  eimp: new Uint8Array([0x00, 0x00, 0x04, 0xd2]), // 1234
  eexp: new Uint8Array([0x00, 0x00, 0x02, 0x37]), // 567
  timestamp: new Uint8Array([0x65, 0x2c, 0xa0, 0x00]), // ejemplo
  battery: new Uint8Array([0x00, 0x64]), // 100
  serial: asciiToBytes('SERIE-00012345'),
  fw: null,
  relay: null,
  tamper: null,
};

function useBLE() {
  const [allDevices, setAllDevices] = useState([]);
  const [connectedDevice, setConnectedDevice] = useState(null);
  const foundOnceRef = useRef(false);
  const connectPromiseRef = useRef(null);

  const createPhaseValues = (phase1, phase2, phase3, enabled) => {
    if (!enabled) return null;
    if (phase2 == null || phase3 == null) return null;
    return [phase1, phase2, phase3];
  };

  const getMockData = () => {
    const serialNumber = MOCK_BLE.serial ? bytesToAscii(MOCK_BLE.serial) : null;
    const fwVersion = MOCK_BLE.fw ? bytesToAscii(MOCK_BLE.fw) : null;
    const relayOn = bytesToFlag(MOCK_BLE.relay);
    const tamperOn = bytesToFlag(MOCK_BLE.tamper);
    const isTriphase = (MOCK_BLE.triphase?.[0] ?? 0) === 1;
    const ampsValue = MOCK_BLE.amps ? s16(MOCK_BLE.amps) / 10 : null;
    const wattsValue = MOCK_BLE.watts ? u16(MOCK_BLE.watts) / 1000 : 0;
    const wattsNegValue = MOCK_BLE.wattsNeg ? u16(MOCK_BLE.wattsNeg) / 1000 : 0;
    const wattsNetValue = wattsValue - wattsNegValue;
    const voltsValue = MOCK_BLE.volts ? u16(MOCK_BLE.volts) / 10 : null;
    const ampsPhase2 = MOCK_BLE.ampsPhase2
      ? s16(MOCK_BLE.ampsPhase2) / 10
      : null;
    const ampsPhase3 = MOCK_BLE.ampsPhase3
      ? s16(MOCK_BLE.ampsPhase3) / 10
      : null;
    const voltsPhase2 = MOCK_BLE.voltsPhase2
      ? u16(MOCK_BLE.voltsPhase2) / 10
      : null;
    const voltsPhase3 = MOCK_BLE.voltsPhase3
      ? u16(MOCK_BLE.voltsPhase3) / 10
      : null;
    const cosphiValue = MOCK_BLE.cosphi ? s16(MOCK_BLE.cosphi) / 100 : null;

    return {
      isTriphase,
      amps: ampsValue,
      ampsPhases: createPhaseValues(
        ampsValue,
        ampsPhase2,
        ampsPhase3,
        isTriphase,
      ),
      watts: wattsNetValue,
      wattsPhases: null,
      volts: voltsValue,
      voltsPhases: createPhaseValues(
        voltsValue,
        voltsPhase2,
        voltsPhase3,
        isTriphase,
      ),
      cosphi: cosphiValue,
      eimp: MOCK_BLE.eimp ? u32(MOCK_BLE.eimp) : null,
      eexp: MOCK_BLE.eexp ? u32(MOCK_BLE.eexp) : null,
      timestamp: MOCK_BLE.timestamp ? u32(MOCK_BLE.timestamp) : null,
      battery: MOCK_BLE.battery ? u16(MOCK_BLE.battery) : null,
      serialNumber,
      fwVersion,
      relayOn,
      tamperOn,
    };
  };

  // ---------------------------------------------------------------------
  // PERMISOS
  // ---------------------------------------------------------------------
  const requestAndroid31Permissions = async () => {
    const bluetoothScanPermission = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
    );
    const bluetoothConnectPermission = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
    );
    const fineLocationPermission = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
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
        );
        return granted === PermissionsAndroid.RESULTS.GRANTED;
      } else {
        return await requestAndroid31Permissions();
      }
    }
    return true;
  };

  // ---------------------------------------------------------------------
  // ESCANEO
  // ---------------------------------------------------------------------
  const stopScan = () => {
    try {
      bleManager.stopDeviceScan();
    } catch { }
  };

  const scanForPeripherals = (onFound) => {
    foundOnceRef.current = false;
    setAllDevices([]);

    bleManager.startDeviceScan(null, null, (error, device) => {
      if (error) {
        console.log('Error en scan:', error);
        return;
      }
      if (!device || foundOnceRef.current) return;

      const name = (device.name || '').toUpperCase();
      if (name === 'ENEL') {
        foundOnceRef.current = true;
        setAllDevices([device]);
        bleManager.stopDeviceScan();
        onFound?.(device);
      }
    });
  };

  // ---------------------------------------------------------------------
  // CONEXIÓN
  // ---------------------------------------------------------------------
  const ensureConnected = async (deviceId) => {
    if (connectPromiseRef.current) return await connectPromiseRef.current;

    const connectPromise = (async () => {
      try {
        const already = await bleManager.isDeviceConnected(deviceId);
        if (already) {
          if (connectedDevice?.id === deviceId) return connectedDevice;
          const [existing] = await bleManager.devices([deviceId]);
          if (existing) {
            setConnectedDevice(existing);
            return existing;
          }
        }
      } catch { }

      console.log('Conectando a', deviceId);

      const dev = await bleManager.connectToDevice(deviceId, {
        autoConnect: false,
      });

      setConnectedDevice(dev);
      await dev.discoverAllServicesAndCharacteristics();

      console.log('Conectado OK');

      return dev;
    })();

    connectPromiseRef.current = connectPromise;
    try {
      return await connectPromise;
    } finally {
      connectPromiseRef.current = null;
    }
  };

  // ---------------------------------------------------------------------
  // DEBUG UUIDs / CARACTERÍSTICAS
  // ---------------------------------------------------------------------
  const debugCharacteristics = async (deviceId) => {
    const dev = await ensureConnected(deviceId);
    const services = await dev.services();

    for (const s of services) {
      console.log('Servicio:', s.uuid);
      const chars = await s.characteristics();
      for (const c of chars) {
        console.log(
          `Char ${c.uuid} | read:${c.isReadable} | writeResp:${c.isWritableWithResponse} | writeNoResp:${c.isWritableWithoutResponse} | notify:${c.isNotifiable}`,
        );
      }
    }
  };

  // ---------------------------------------------------------------------
  // ESCRITURA UNIVERSAL CON LOGS
  // ---------------------------------------------------------------------
  const writeCharacteristic = async (deviceId, charUUID, valueB64) => {
    const dev = await ensureConnected(deviceId);

    try {
      const result = await dev.writeCharacteristicWithResponseForService(
        SERVICE_UUID,
        charUUID,
        valueB64,
      );
      return result;
    } catch (e) {
      console.log('ERROR al escribir', charUUID);
      console.log(e);
      throw e;
    }
  };

  // ---------------------------------------------------------------------
  // ESCRITURA DE LA CA (6 bytes)
  // ---------------------------------------------------------------------
  const writeAca = async (deviceId, acaBytes) => {
    const b64 = bytesToB64(acaBytes);
    return await writeCharacteristic(deviceId, ACA_UUID, b64);
  };

  // ---------------------------------------------------------------------
  // ESCRITURA DE CONTRASEÑA
  // ---------------------------------------------------------------------
  const hexToBytes = (hex) => {
    if (!hex) return new Uint8Array(0);
    const clean = hex.replace(/[^0-9a-fA-F]/g, '');
    if (clean.length % 2 !== 0)
      throw new Error('HEX inválido: longitud impar.');
    const out = new Uint8Array(clean.length / 2);
    for (let i = 0; i < clean.length; i += 2)
      out[i / 2] = parseInt(clean.slice(i + 0, i + 2), 16);
    return out;
  };
  const writeKeyHex = async (deviceId, hexString) => {
    try {
      // Convertir HEX → bytes reales
      const keyBytes = hexToBytes(hexString);

      // Convertir bytes → base64 (STRING)
      const keyB64 = bytesToB64(keyBytes);

      // Enviar como base64 string
      return await writeCharacteristic(deviceId, KEY_UUID, keyB64, true);
    } catch (e) {
      console.log('Error writeKeyHex:', e);
      throw e;
    }
  };

  // ---------------------------------------------------------------------
  // LECTURAS
  // ---------------------------------------------------------------------
  const readSizeAndListItems = async (deviceId) => {
    try {
      const dev = await ensureConnected(deviceId);

      const lenChar = await dev.readCharacteristicForService(
        SERVICE_UUID,
        LENGTH_UUID,
      );
      const size = b64ToBytes(lenChar.value)[0] || 0;

      const listChar = await dev.readCharacteristicForService(
        SERVICE_UUID,
        LIST_UUID,
      );
      const listBytes = b64ToBytes(listChar.value);

      const items = [];
      for (let i = 0; i < size; i++) {
        const chunk = listBytes.slice(i * 6, i * 6 + 6);
        items.push({ index: i, bytes: chunk, hex: bytesToHex(chunk) });
      }
      return { size, items };
    } catch (e) {
      console.log('Error en readSizeAndListItems:', e);
      return { size: 0, items: [] };
    }
  };

  const readDataCharacteristics = async (deviceId) => {
    try {
      if (MOCK_BLE.enabled) {
        return getMockData();
      }

      const dev = await ensureConnected(deviceId);

      const readBytes = async (uuid) => {
        try {
          const res = await dev.readCharacteristicForService(
            SERVICE_UUID,
            uuid,
          );
          if (!res?.value) return null;
          return b64ToBytes(res.value);
        } catch (e) {
          console.log('Error al leer', uuid, e);
          return null;
        }
      };

      const a = await readBytes(AMPS_UUID);
      const w = await readBytes(WATTS_UUID);
      const wNeg = await readBytes(WATTS_NEG_UUID);
      const v = await readBytes(VOLTS_UUID);
      const triphaseBytes = await readBytes(TRIPHASE_UUID);
      const cos = await readBytes(COSPHI_UUID);
      const eimp = await readBytes(EIMP_UUID);
      const eexp = await readBytes(EEXP_UUID);
      const t = await readBytes(TIMESTAMP_UUID);
      const batteryBytes = await readBytes(BATTERY_UUID);
      const serialBytes = await readBytes(SERIAL_UUID);
      const fwBytes = await readBytes(FW_UUID);
      const relayBytes = await readBytes(RELAY_UUID);
      const tamperBytes = await readBytes(TAMPER_UUID);
      const serialNumber = serialBytes ? bytesToAscii(serialBytes) : null;
      const fwVersion = fwBytes ? bytesToAscii(fwBytes) : null;
      const relayOn = bytesToFlag(relayBytes);
      const tamperOn = bytesToFlag(tamperBytes);
      const batteryValue = batteryBytes
        ? batteryBytes.length === 1
          ? batteryBytes[0]
          : u16(batteryBytes)
        : null;

      const isTriphase = (triphaseBytes?.[0] ?? 0) === 1;
      // Console measures ....>
      console.log(
        'volts: ', u16(v), ',',
        'cosphi: ', u16(cos), ',',
        'watts: ', u16(w), ',',
        'amps: ', u16(a), ',',
        'eimp: ', u16(eimp), ',',
        'relay: ', relayOn, ',',
        'tamper: ', tamperOn, ',',
        'triphasic: ', isTriphase, ',',
        'stamp: ', u32(t)
      );

      const ampsValue = a ? s16(a) / 10 : null;
      const wattsValue = w ? u16(w) / 1000 : 0;
      const wattsNegValue = wNeg ? u16(wNeg) / 1000 : 0;
      const wattsNetValue = wattsValue - wattsNegValue;
      const voltsValue = v ? u16(v) / 10 : null;

      let ampsPhase2 = null;
      let ampsPhase3 = null;
      let voltsPhase2 = null;
      let voltsPhase3 = null;

      if (isTriphase) {
        const a2 = await readBytes(AMPS_PHASE2_UUID);
        const a3 = await readBytes(AMPS_PHASE3_UUID);
        const v2 = await readBytes(VOLTS_PHASE2_UUID);
        const v3 = await readBytes(VOLTS_PHASE3_UUID);
        ampsPhase2 = a2 ? s16(a2) / 10 : null;
        ampsPhase3 = a3 ? s16(a3) / 10 : null;
        voltsPhase2 = v2 ? u16(v2) / 10 : null;
        voltsPhase3 = v3 ? u16(v3) / 10 : null;
      }
      const cosphiValue = cos ? s16(cos) / 100 : null;

      return {
        isTriphase,
        amps: ampsValue,
        ampsPhases: createPhaseValues(
          ampsValue,
          ampsPhase2,
          ampsPhase3,
          isTriphase,
        ),
        watts: wattsNetValue,
        wattsPhases: null,
        volts: voltsValue,
        voltsPhases: createPhaseValues(
          voltsValue,
          voltsPhase2,
          voltsPhase3,
          isTriphase,
        ),
        cosphi: cosphiValue,
        eimp: eimp ? u32(eimp) : null,
        eexp: eexp ? u32(eexp) : null,
        timestamp: t ? u32(t) : null,
        battery: batteryValue,
        serialNumber,
        fwVersion,
        relayOn,
        tamperOn,
      };
    } catch (e) {
      console.log('Error en readData:', e);
      return {
        isTriphase: false,
        amps: null,
        ampsPhases: null,
        watts: null,
        wattsPhases: null,
        volts: null,
        voltsPhases: null,
        cosphi: null,
        eimp: null,
        eexp: null,
        timestamp: null,
        battery: null,
        serialNumber: null,
        fwVersion: null,
        relayOn: null,
        tamperOn: null,
      };
    }
  };

  const readBatteryCharacteristic = async (deviceId) => {
    try {
      if (MOCK_BLE.enabled) {
        return MOCK_BLE.battery ? u16(MOCK_BLE.battery) : null;
      }

      const dev = await ensureConnected(deviceId);
      const res = await dev.readCharacteristicForService(
        SERVICE_UUID,
        BATTERY_UUID,
      );
      if (!res?.value) return null;
      const batteryBytes = b64ToBytes(res.value);
      return batteryBytes.length === 1 ? batteryBytes[0] : u16(batteryBytes);
    } catch (e) {
      console.log('Error al leer bateria:', e);
      return null;
    }
  };

  const readFirmwareVersion = async (deviceId) => {
    try {
      if (MOCK_BLE.enabled) {
        return MOCK_BLE.fw ? bytesToAscii(MOCK_BLE.fw) : null;
      }

      const dev = await ensureConnected(deviceId);
      const res = await dev.readCharacteristicForService(SERVICE_UUID, FW_UUID);
      if (!res?.value) return null;
      const fwBytes = b64ToBytes(res.value);
      return bytesToAscii(fwBytes) || null;
    } catch (e) {
      console.log('Error al leer firmware:', e);
      return null;
    }
  };

  // ---------------------------------------------------------------------
  return {
    allDevices,
    connectedDevice,
    stopScan,
    requestPermissions,
    scanForPeripherals,
    ensureConnected,
    debugCharacteristics,
    readSizeAndListItems,
    readDataCharacteristics,
    readBatteryCharacteristic,
    readFirmwareVersion,
    writeAca,
    writeKeyHex,
  };
}

export default useBLE;
