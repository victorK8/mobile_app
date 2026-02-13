import { LinearGradient } from 'expo-linear-gradient';
import { View } from 'react-native';

export function Screen({ children }) {
  return (
    <LinearGradient
      colors={['#FFFFFF', '#0063F7']}
      start={{ x: 0, y: 0 }}
      end={{ x: 0, y: 1 }}
      style={{ flex: 1, paddingTop: 16, paddingHorizontal: 8 }}
    >
      <View style={{ flex: 1 }}>{children}</View>
    </LinearGradient>
  );
}
