import {
  View,
  Text,
  TextInput,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import React, {useState} from 'react';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import useLightStatusBar from '../../hooks/useLightStatusBar';
import {goBack, navigateTo} from '../../utils/navigation';
import {useNavigation} from '@react-navigation/native';
import {
  ChevronLeft,
  LogOut,
  Search,
  User,
  ShoppingCart,
  Shield,
  HelpCircle,
  MessageSquare,
} from 'lucide-react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import UserAvatar from '../../components/molecules/UserAvatar';
import {useUserContext} from '../../context/UserContext';
import AuthService from '../../services/AuthService';
import {useTheme} from '../../theme/useTheme';
import {useFeedbackPrompt} from '../../context/FeedbackPromptContext';

// Height of the gold header below the status bar
const HEADER_HEIGHT = 128;

const InitialScreen = () => {
  const insets = useSafeAreaInsets();
  useLightStatusBar();
  const navigation = useNavigation();
  const {user, logoutUser} = useUserContext();
  const [search, setSearch] = useState('');
  const {colors} = useTheme();
  const {openFeedbackForm} = useFeedbackPrompt();

  const iconMap = {
    User,
    ShoppingCart,
    Shield,
    HelpCircle,
  };

  const settings_data = [
    {
      icon: 'User',
      title: 'Profile & Preference',
      subtitle: 'Personal info, account settings, preferences',
      tags: [
        'Profile Information',
        'Design Style Preferences',
        // 'Language & Region', // not implemented on Profile & Preferences
        'Light & Dark Mode',
      ],
      screen: 'ProfilePreferences',
    },
    {
      icon: 'ShoppingCart',
      title: 'Shopping',
      subtitle: 'Purchase and payment settings',
      tags: [
        // 'Payment Methods',
        'Subscription Plan',
        // 'Purchase History',
        // '+1 more', // no 4th section on the Shopping screen
      ],
      screen: 'Shopping',
    },
    {
      icon: 'Shield',
      title: 'Security & Privacy',
      subtitle: 'Protect your account and data',
      // Also what the settings search matches on
      tags: [
        'Password & Security',
        'Privacy Settings',
        'Blocked Users',
        'Privacy Policy',
        'Terms of Use',
        'Credits & Licences',
        'Delete Account',
        // 'Data Export', // not implemented on Security & Privacy
      ],
      screen: 'SecurityPrivacy',
    },
    {
      icon: 'HelpCircle',
      title: 'Help & Feedback',
      subtitle: 'Get Support & Share Feedback',
      tags: ['FAQs', 'Contact Support', 'Send Feedback', 'App Information'],
      screen: 'HelpFeedback',
    },
  ];

  const q = search.trim().toLowerCase();
  const visibleSections = q
    ? settings_data.filter(
        s =>
          s.title.toLowerCase().includes(q) ||
          s.subtitle.toLowerCase().includes(q) ||
          s.tags.some(t => t.toLowerCase().includes(q)),
      )
    : settings_data;

  const displayName =
    user?.first_name && user?.last_name
      ? `${user.first_name} ${user.last_name}`
      : (user?.email ?? 'Guest');

  const handleLogout = async () => {
    try {
      const token = await AsyncStorage.getItem('token');
      if (token) {
        await AuthService.signOut(token);
      }
    } catch {
      // Sign-out API failure shouldn't block local logout
    }
    await logoutUser();
  };

  return (
    <SafeAreaView
      edges={['bottom', 'left', 'right']}
      className="flex-1 bg-offWhite dark:bg-night gap-5">
      {/* Gold header, from the very top of the screen (behind the status
          bar), as in the design */}
      <View
        className="bg-brand w-full flex flex-row justify-start items-center pl-5"
        style={{height: HEADER_HEIGHT + insets.top, paddingTop: insets.top}}>
        <ChevronLeft
          className="text-white dark:text-night"
          size={24}
          onPress={() => goBack(navigation)}
        />

        <View className="flex flex-row justify-start items-center px-2">
          {/* avatar */}
          <UserAvatar
            profilePicture={user?.profile_picture}
            firstName={user?.first_name}
            lastName={user?.last_name}
            email={user?.email}
            size={48}
          />
          {/* flex with text */}
          <View className="text-white dark:text-night flex flex-col ml-4">
            <Text className="text-white dark:text-night text-md font-cormorant">
              {displayName}
            </Text>
            <Text className="text-white dark:text-night text-sm font-dm-sans">
              Manage your PlaDomus
            </Text>
            <Text className="text-white dark:text-night text-sm font-dm-sans">
              experience
            </Text>
          </View>
        </View>
      </View>

      <ScrollView className="py-6 px-5 flex-col space-y-5">
        <View className="flex flex-row items-center border border-[#2C2C2C1A] dark:border-night-border bg-white dark:bg-night-surface mb-1.5 rounded-md px-2 py-3 font-dm-sans">
          <Search color={colors.textMuted} size={18} />
          <TextInput
            className="w-full ml-2 text-[#2C2C2C] dark:text-night-text"
            autoCapitalize="none"
            placeholderTextColor={colors.textMuted}
            placeholder="Search settings"
            value={search}
            onChangeText={setSearch}
          />
        </View>
        {visibleSections.map((section, i) => {
          const Icon = iconMap[section?.icon as keyof typeof iconMap];
          return (
            <TouchableOpacity
              key={i}
              onPress={() => navigateTo(navigation, section.screen)}
              className="w-full border-[1px] border-[#2C2C2C33] dark:border-night-border bg-transparent dark:bg-night-surface rounded-[16px] flex flex-row min-h-[196px] p-6">
              <View className="bg-[#C1A36A26] w-[42px] h-[39px] rounded-md flex items-center justify-center">
                <Icon color={colors.brand} size={18} />
              </View>

              <View className="text-white flex-1 flex flex-col ml-4 space-y-2">
                <Text className="text-[#2C2C2C] dark:text-night-text-primary text-2xl font-cormorant">
                  {section.title}
                </Text>
                <Text className="text-[#2C2C2C] dark:text-night-text-secondary text-sm font-dm-sans">
                  {section.subtitle}
                </Text>

                <View className="flex flex-row gap-2 flex-wrap w-full">
                  {section.tags.map((each, idx) => {
                    return (
                      <View
                        key={idx}
                        className="bg-[#2C2C2C0D] dark:bg-night-muted rounded-[10px] self-start w-auto p-1">
                        <Text className="text-[#2C2C2C80] dark:text-night-text-muted text-sm font-dm-sans ">
                          {each}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              </View>
            </TouchableOpacity>
          );
        })}

        {/* Beta feedback: opens the Google Form (config/feedback.ts) */}
        <TouchableOpacity
          onPress={openFeedbackForm}
          className="w-full border-[1px] border-[#2C2C2C33] dark:border-night-border dark:bg-night-surface rounded-[16px] flex flex-row items-center p-6 mb-4">
          <View className="bg-[#C1A36A26] w-[42px] h-[39px] rounded-md flex items-center justify-center">
            <MessageSquare color={colors.brand} size={18} />
          </View>
          <Text className="text-[#2C2C2C] dark:text-night-text-primary text-xl font-cormorant ml-4">
            Send Beta Feedback
          </Text>
        </TouchableOpacity>

        {/* Log out */}
        <TouchableOpacity
          onPress={handleLogout}
          className="w-full border-[1px] border-[#2C2C2C33] dark:border-night-border dark:bg-night-surface rounded-[16px] flex flex-row items-center p-6 mb-10">
          <View className="bg-[#D216161A] w-[42px] h-[39px] rounded-md flex items-center justify-center">
            <LogOut color={colors.danger} size={18} />
          </View>
          <Text className="text-[#D21616] dark:text-[#FF6B6B] text-xl font-cormorant ml-4">
            Log Out
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
};

export default InitialScreen;
