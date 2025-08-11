import { Stack } from 'expo-router';
import { View, Image } from 'react-native';

function HeaderTitle() {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <Image
        source={require('../assets/Circe-color.png')}
        style={{ width: 70, height: 70, marginRight: 8, resizeMode: 'contain' }}
      />
    </View>
  );
}

export default function Layout() {
  return (
    <Stack
      screenOptions={{
        title: 'PMMA App',
        headerTintColor: 'black',
        headerRight: (props) => <HeaderTitle {...props} />,
        headerBackground: () => (
          <View style={{ flex: 1 }}>
            <View style={{ flex: 1, backgroundColor: 'rgba(34,197,94,0.5)' }} />
            <View
              style={{ height: 3, backgroundColor: 'rgba(34,197,94,0.4)' }}
            />
          </View>
        ),
      }}
    />
  );
}
