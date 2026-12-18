import { NavigationContainer, DarkTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { CallScreen } from '../screens/CallScreen';
import { ClientScreen } from '../screens/ClientScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { HostScreen } from '../screens/HostScreen';
import { colors } from '../theme/colors';
import { fonts } from '../theme/fonts';
import type { RootStackParamList } from '../types/navigation';

const Stack = createNativeStackNavigator<RootStackParamList>();

const navTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: colors.background,
    card: colors.background,
    text: colors.text,
    border: colors.borderSoft,
    primary: colors.primary,
  },
};

export function RootNavigator() {
  return (
    <NavigationContainer theme={navTheme}>
      <Stack.Navigator
        initialRouteName="Home"
        screenOptions={{
          headerStyle: {
            backgroundColor: colors.background,
          },
          headerShadowVisible: false,
          headerTintColor: colors.primary,
          headerTitleStyle: {
            fontFamily: fonts.semibold,
            fontWeight: '600',
            color: colors.text,
            fontSize: 17,
          },
          contentStyle: { backgroundColor: colors.background },
          animation: 'fade_from_bottom',
        }}>
        <Stack.Screen
          name="Home"
          component={HomeScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen name="Host" component={HostScreen} />
        <Stack.Screen name="Client" component={ClientScreen} />
        <Stack.Screen
          name="Call"
          component={CallScreen}
          options={{
            headerShown: false,
            gestureEnabled: false,
            animationTypeForReplace: 'pop',
          }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
