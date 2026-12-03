import type { ComponentProps } from 'react';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

export type AppIconName = ComponentProps<typeof MaterialCommunityIcons>['name'];