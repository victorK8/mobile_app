// app/[device].js
import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ActivityIndicator,
  Platform,
  Modal,
  TouchableOpacity,
  ScrollView,
  TextInput,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import { Screen } from '../components/Screen';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import useBLE from '../hooks/useBLE';

const normalizeHex = (value) =>
  String(value || '')
    .replace(/[^a-fA-F0-9]/g, '')
    .toUpperCase();

const parseCredentialsCsv = (content) => {
  const rows = String(content || '')
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((row) => row.trim())
    .filter(Boolean);

  if (!rows.length) {
    return { ok: false, error: 'El archivo esta vacio.', credentials: {} };
  }

  const separator =
    (rows[0].match(/;/g) || []).length > (rows[0].match(/,/g) || []).length
      ? ';'
      : ',';

  const parsed = {};
  let validRows = 0;
  let skippedRows = 0;

  for (const [index, row] of rows.entries()) {
    const cols = row
      .split(separator)
      .map((col) => col.trim().replace(/^"(.*)"$/, '$1'));

    if (cols.length < 2) {
      skippedRows += 1;
      continue;
    }

    const aca = normalizeHex(cols[0]);
    const key = normalizeHex(cols[1]);
    const serial = cols[2]?.trim() || '';

    if (index === 0 && aca === 'ACA' && key === 'KEY') continue;
    if (!aca || !key) {
      skippedRows += 1;
      continue;
    }

    parsed[aca] = {
      aca,
      key,
      serial,
    };
    validRows += 1;
  }

  if (!validRows) {
    return {
      ok: false,
      error:
        'No se encontraron filas validas. Formato esperado: ACA, KEY, NUMERO DE SERIE.',
      credentials: {},
    };
  }

  return {
    ok: true,
    credentials: parsed,
    validRows,
    skippedRows,
  };
};

/* --------------------------------------------------
   DROPDOWN 6B (selector de contadores)
-------------------------------------------------- */
function Dropdown6B({ items, selectedIndex, onChange, getCredentialStatus }) {
  const [open, setOpen] = useState(false);
  const selected = items.find((i) => i.index === selectedIndex);

  return (
    <View>
      <TouchableOpacity
        className="h-16 justify-center rounded-xl border border-black bg-white px-4"
        onPress={() => setOpen(true)}
        activeOpacity={0.85}
      >
        <Text className="text-enel-gray900 text-base">
          {selected ? `#${selected.index} — ${selected.hex}` : 'Seleccionar…'}
        </Text>
      </TouchableOpacity>

      <Modal visible={open} transparent animationType="fade">
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => setOpen(false)}
          className="flex-1 justify-center bg-[rgba(0,0,0,0.35)] p-4"
        >
          <TouchableOpacity
            activeOpacity={1}
            onPress={() => { }}
            className="max-h-[75%] overflow-hidden rounded-xl border border-black bg-white"
          >
            <Text className="border-b border-black p-3 font-semibold text-lg">
              Elija un contador
            </Text>

            <ScrollView className="px-3">
              {items.map((it) => {
                const status = getCredentialStatus?.(it);
                const statusColor =
                  status?.kind === 'correct'
                    ? '#15803d'
                    : status?.kind === 'incorrect'
                      ? '#b91c1c'
                      : '#6b7280';

                return (
                  <TouchableOpacity
                    key={it.index}
                    onPress={() => {
                      onChange?.(it.index);
                      setOpen(false);
                    }}
                    className="py-4"
                  >
                    <Text
                      style={{
                        fontFamily: Platform.select({
                          ios: 'Menlo',
                          android: 'monospace',
                        }),
                        fontSize: 16,
                      }}
                    >
                      #{it.index} — {it.hex}
                    </Text>
                    {status?.label ? (
                      <Text
                        className="mt-1 text-xs font-semibold"
                        style={{ color: statusColor }}
                      >
                        {status.label}
                      </Text>
                    ) : null}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <TouchableOpacity
              onPress={() => setOpen(false)}
              className="items-center p-4"
            >
              <Text className="font-bold text-enel-blue text-lg">Cerrar</Text>
            </TouchableOpacity>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

/* --------------------------------------------------
   MODAL DE CONTRASEÑA
-------------------------------------------------- */
function PasswordModal({
  visible,
  onClose,
  onSave,
  initialValue = '',
  counterLabel = '',
  initialError = '',
}) {
  const [pwd, setPwd] = useState(initialValue);
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setPwd(initialValue || '');
    setError(initialError || '');
    setShow(false);
  }, [visible, initialValue, initialError]);

  const handleSave = () => {
    if (!pwd.trim()) {
      setError('La contraseña no puede estar vacía.');
      return;
    }
    onSave?.(pwd);
  };

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View
        style={{
          flex: 1,
          justifyContent: 'center',
          alignItems: 'center',
        }}
      >
        {/* Overlay realmente visible */}
        <View
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0,0,0,0.55)',
          }}
        />

        {/* Contenido del modal */}
        <View className="rounded-xl border border-black bg-white p-4 w-[90%]">
          <Text className="mb-1 font-semibold text-lg">
            Introduce la contraseña
          </Text>
          {!!counterLabel && (
            <Text className="mb-3 text-enel-gray700 text-base">
              {counterLabel}
            </Text>
          )}

          <View className="flex-row items-center rounded-lg border border-black px-3 py-2">
            <TextInput
              value={pwd}
              onChangeText={setPwd}
              placeholder="Contraseña (HEX)"
              placeholderTextColor="#6b7280"
              secureTextEntry={!show}
              className="flex-1 py-2 text-lg text-black"
              autoCapitalize="none"
              autoCorrect={false}
            />

            <TouchableOpacity onPress={() => setShow(!show)}>
              <Text className="font-bold text-enel-blue text-base">
                {show ? 'Ocultar' : 'Mostrar'}
              </Text>
            </TouchableOpacity>
          </View>

          {error ? (
            <Text className="mt-1 text-enel-red text-sm">{error}</Text>
          ) : null}

          {/* Botón guardar */}
          <TouchableOpacity
            onPress={handleSave}
            activeOpacity={0.85}
            className="mt-5 h-16 w-full items-center justify-center rounded-xl border border-black bg-enel-green"
          >
            <Text className="text-white font-extrabold text-lg">
              Guardar contraseña
            </Text>
          </TouchableOpacity>

          {/* Botón cancelar */}
          <TouchableOpacity
            onPress={onClose}
            activeOpacity={0.85}
            className="mt-3 h-16 w-full items-center justify-center rounded-xl border border-black bg-white"
          >
            <Text className="text-enel-gray700 font-bold text-lg">
              Cancelar
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

/* --------------------------------------------------
   PANTALLA PRINCIPAL DEL DISPOSITIVO
-------------------------------------------------- */
export default function DeviceScreen() {
  const { device: id, name } = useLocalSearchParams();
  const router = useRouter();
  const { readSizeAndListItems, readFirmwareVersion } = useBLE();

  const [loading, setLoading] = useState(true);
  const [items6B, setItems6B] = useState([]);
  const [selectedIndex, setSelectedIndex] = useState(null);
  const [fwVersion, setFwVersion] = useState(null);

  const [passwords, setPasswords] = useState({});
  const [csvCredentials, setCsvCredentials] = useState({});
  const [csvFileName, setCsvFileName] = useState('');
  const [csvStatus, setCsvStatus] = useState('');
  const [csvStatusKind, setCsvStatusKind] = useState('idle');
  const [importingCsv, setImportingCsv] = useState(false);
  const [pwdModalVisible, setPwdModalVisible] = useState(false);
  const [pwdModalIndex, setPwdModalIndex] = useState(null);
  const [pwdModalError, setPwdModalError] = useState('');

  /* ------------------------ Cargar contadores ------------------------ */
  const load = async () => {
    setLoading(true);
    try {
      const { items } = await readSizeAndListItems(id);
      setItems6B(items || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [id]);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!id) return;
      const fw = await readFirmwareVersion(id);
      if (active) setFwVersion(fw || null);
    })();
    return () => {
      active = false;
    };
  }, [id]);

  const openMeasures = (index, pwd, authSource = 'manual') => {
    if (index == null || !pwd) return;
    router.push({
      pathname: '/measures',
      params: { device: id, name, index: String(index), pwd, authSource },
    });
  };

  const handleSelect = (index) => {
    if (index === selectedIndex) return;
    setSelectedIndex(index);

    const item = items6B.find((entry) => entry.index === index);
    const csvMatch = item ? csvCredentials[normalizeHex(item.hex)] : null;
    if (!csvMatch?.key) return;

    setPasswords((prev) => ({
      ...prev,
      [index]: csvMatch.key,
    }));
    openMeasures(index, csvMatch.key, 'csv');
  };

  /* ------------------------ Guardar contraseña ------------------------ */
  const handleSavePassword = async (pwd) => {
    if (pwdModalIndex == null) return;

    setPasswords((prev) => ({
      ...prev,
      [pwdModalIndex]: pwd,
    }));

    setPwdModalVisible(false);
    setPwdModalError('');
    openMeasures(pwdModalIndex, pwd, 'manual');
  };

  const handleImportCsv = async () => {
    setImportingCsv(true);
    setCsvStatus('');
    setCsvStatusKind('idle');

    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['text/csv', 'text/comma-separated-values', 'text/plain'],
        copyToCacheDirectory: true,
        multiple: false,
      });

      if (result.canceled) return;

      const asset = result.assets?.[0];
      if (!asset?.uri) {
        setCsvStatus('Error al cargar.');
        setCsvStatusKind('error');
        return;
      }

      const content = await FileSystem.readAsStringAsync(asset.uri, {
        encoding: FileSystem.EncodingType.UTF8,
      });
      const parsedResult = parseCredentialsCsv(content);
      const count = Object.keys(parsedResult.credentials || {}).length;

      if (!parsedResult.ok || !count) {
        setCsvStatus(
          parsedResult.error
            ? `Error al cargar. ${parsedResult.error}`
            : 'Error al cargar.',
        );
        setCsvStatusKind('error');
        setCsvCredentials({});
        setCsvFileName('');
        return;
      }

      setCsvCredentials(parsedResult.credentials);
      setCsvFileName(asset.name || 'credenciales.csv');
      setCsvStatus('Cargado correctamente.');
      setCsvStatusKind('success');
    } catch (error) {
      console.log('Error al importar CSV:', error);
      setCsvStatus('Error al cargar.');
      setCsvStatusKind('error');
    } finally {
      setImportingCsv(false);
    }
  };

  const getCredentialStatus = (item) => {
    if (!Object.keys(csvCredentials).length) return null;
    const match = csvCredentials[normalizeHex(item.hex)];
    if (!match?.key) {
      return { kind: 'missing', label: 'Sin coincidencia' };
    }
    return { kind: 'correct', label: 'Credencial CSV cargada' };
  };

  const selectedPwd =
    selectedIndex != null ? passwords[selectedIndex] : undefined;
  /////////////////////////////////////////////////////////////////////////////////////////////////////////////////
  ///////////////////////////////////////////////   RENDER COMPLETO   ////////////////////////////////////////////
  /////////////////////////////////////////////////////////////////////////////////////////////////////////////////

  return (
    <Screen>
      <Stack.Screen
        options={{
          headerTitle: () => (
            <View>
              <Text className="text-sm font-extrabold text-enel-gray900">
                {String(name || 'Dispositivo')}
              </Text>
              {fwVersion ? (
                <Text className="mt-0.5 text-[10px] italic text-enel-gray400">
                  {fwVersion}
                </Text>
              ) : null}
            </View>
          ),
        }}
      />

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
      >
        {/* ------------ Selector de contador ------------ */}
        <View className="mb-4 rounded-2xl border border-black bg-white p-4">
          <Text className="text-xs font-semibold text-enel-gray900 mb-2">
            Contador
          </Text>

          {!loading ? (
            <Dropdown6B
              items={items6B}
              selectedIndex={selectedIndex}
              onChange={handleSelect}
              getCredentialStatus={getCredentialStatus}
            />
          ) : (
            <View className="flex-row items-center gap-2">
              <ActivityIndicator size="small" />
              <Text>Buscando…</Text>
            </View>
          )}

          {!loading && (
            <>
              <TouchableOpacity
                onPress={load}
                className="mt-4 h-16 w-full items-center justify-center rounded-xl border border-black bg-enel-blue"
              >
                <Text className="text-white font-extrabold text-base">
                  Actualizar contadores
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleImportCsv}
                disabled={importingCsv}
                className={`mt-3 h-16 w-full items-center justify-center rounded-xl border border-black ${importingCsv ? 'bg-enel-gray50' : 'bg-white'
                  }`}
              >
                {importingCsv ? (
                  <ActivityIndicator size="small" />
                ) : (
                  <Text className="text-base font-semibold text-enel-gray900">
                    Cargar CSV de credenciales
                  </Text>
                )}
              </TouchableOpacity>

              {csvFileName ? (
                <Text className="mt-2 text-sm text-enel-gray700">
                  Archivo: {csvFileName}
                </Text>
              ) : null}
              {csvStatus ? (
                <Text
                  className="mt-1 text-sm"
                  style={{
                    color:
                      csvStatusKind === 'error'
                        ? '#b91c1c'
                        : csvStatusKind === 'success'
                          ? '#15803d'
                          : '#374151',
                  }}
                >
                  {csvStatus}
                </Text>
              ) : null}
            </>
          )}

          {selectedIndex != null && (
            <View className="mt-6 border-t border-black pt-4">
              <Text className="text-sm text-enel-gray700 mb-3">
                {selectedPwd ? 'Contraseña guardada' : 'No hay contraseña'}
              </Text>

              <TouchableOpacity
                onPress={() => {
                  setPwdModalIndex(selectedIndex);
                  setPwdModalError('');
                  setPwdModalVisible(true);
                }}
                className="h-16 w-full items-center justify-center rounded-xl border border-black bg-white"
              >
                <Text className="text-base font-semibold text-enel-gray900">
                  {selectedPwd ? 'Cambiar contraseña' : 'Introducir contraseña'}
                </Text>
              </TouchableOpacity>

              <View className="mt-4">
                {selectedPwd ? (
                  <TouchableOpacity
                    onPress={() => openMeasures(selectedIndex, selectedPwd)}
                    className="h-16 w-full items-center justify-center rounded-xl border border-black bg-enel-blue"
                  >
                    <Text className="text-white font-extrabold text-base">
                      Ver medidas
                    </Text>
                  </TouchableOpacity>
                ) : (
                  <Text className="text-sm text-enel-gray700">
                    Introduce la contraseña para ver las medidas.
                  </Text>
                )}
              </View>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Modal contraseña */}
      <PasswordModal
        visible={pwdModalVisible}
        onClose={() => {
          setPwdModalVisible(false);
          setPwdModalError('');
        }}
        onSave={handleSavePassword}
        initialValue={
          pwdModalIndex != null ? passwords[pwdModalIndex] || '' : ''
        }
        initialError={pwdModalError}
        counterLabel={
          pwdModalIndex != null
            ? `Contador #${pwdModalIndex} — ${items6B.find((i) => i.index === pwdModalIndex)?.hex || ''
            }`
            : ''
        }
      />
    </Screen>
  );
}