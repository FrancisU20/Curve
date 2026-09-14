import { borderRadius, colors, rh, rw } from '@/theme';
import { useTheme } from '@/theme/ThemeContext';
import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, usePathname } from 'expo-router';

const tabs = [
  { icon: 'calendar-outline',      route: '/(client)/class'            },
  { icon: 'journal-outline',         route: '/(client)/user-class'      },
  { icon: 'home-outline',           route: '/(client)/dashboard'       },
  { icon: 'chatbubble-outline',     route: '/(client)/contact'         },
  { icon: 'person-circle-outline',  route: '/(client)/my-account'      },
] as const;

export function ClientNavBar() {
  const router   = useRouter();
  const pathname = usePathname();
  const insets   = useSafeAreaInsets();
  const theme    = useTheme();

  return (
    <View style={[styles.wrapper, { paddingBottom: insets.bottom + rh(8) }]}>
      <View style={styles.pill}>
        {tabs.map((tab) => {
          const segment  = tab.route.replace('/(client)/', '');
          const isActive = pathname === `/${segment}` || pathname.startsWith(`/${segment}/`);
          return (
            <TouchableOpacity
              key={tab.route}
              onPress={() => router.push(tab.route as any)}
              style={styles.tab}
              activeOpacity={0.7}
            >
              <Ionicons
                name={tab.icon as any}
                size={rw(24)}
                color={isActive ? theme.brand200 : colors.white100}
              />
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    paddingHorizontal: rw(16),
    paddingTop: rh(8),
    backgroundColor: colors.transparent,
  },
  pill: {
    flexDirection: 'row',
    backgroundColor: colors.black100,
    borderRadius: 50,
    height: rh(58),
    alignItems: 'center',
    justifyContent: 'space-evenly',
    paddingHorizontal: rw(8),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
  },
});
