import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { useAppTheme } from "@/contexts/ThemeContext";
import { MaterialIcons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
    Alert,
    Dimensions,
    FlatList,
    NativeScrollEvent,
    NativeSyntheticEvent,
    ScrollView,
    StyleSheet,
    TouchableOpacity,
    View,
} from "react-native";
import { getSupabaseClient } from "../../supabaseClient";

const inspirationImages = [
  {
    id: "1",
    uri: "https://i.ibb.co/Z67sWZQy/pexels-olenkabohovyk-3806690.jpg",
  },
  { id: "2", uri: "https://i.ibb.co/1YWKVgdK/pexels-thirdman-5961730.jpg" },
  { id: "3", uri: "https://i.ibb.co/xKqDMYy2/pexels-alexfu-945966.jpg" },
  { id: "4", uri: "https://i.ibb.co/MDm2pvGV/pexels-moe-magners-6668922.jpg" },
  { id: "5", uri: "https://i.ibb.co/1G12N2rq/pexels-ann-h-45017-10834238.jpg" },
  { id: "6", uri: "https://i.ibb.co/N6khSCWF/pexels-ann-h-45017-32255990.jpg" },
];

const quotes = [
  "Love is not about how many days, months, or years you have been together. Love is about how much you love each other every single day.",
  "The best thing to hold onto in life is each other.",
  "Love is composed of a single soul inhabiting two bodies.",
  "You know you're in love when you can't fall asleep because reality is finally better than your dreams.",
  "Love is when the other person's happiness is more important than your own.",
  "Success starts in your mind, not in your hands,",
  "Discipline will take you where motivation can't,",
  "Small habits build big futures,",
  "Pain today creates strength tomorrow,",
  "You grow through what you go through,",
  // Add more quotes as needed
  "Success loves discipline,",
  "Don’t quit on yourself,",
  "Be stronger than your excuses,",
  "Every day is a new chance,",
  "Stay focused on your goals,",
  "Work until it works,",
  "Keep pushing forward,",
  "Discipline over motivation,",

  "Build habits, not excuses,",
  "Stay patient with your journey,",
  "Hard times create warriors,",
  "Push beyond your limits,",
  "Your mindset is your weapon,",
  "Success requires effort,",
  "Never settle for less,",
  "Stay committed to growth,",
  "Keep your vision alive,",
  "Dream big, work hard,",

  "Struggle builds character,",
  "Stay focused through chaos,",
  "Consistency is key,",
  "Work for it every day,",
  "Stay hungry for success,",
  "Discipline drives results,",
  "Push harder every day,",
  "Growth takes time,",
  "Stay locked in,",
  "Effort creates results,",

  "Keep showing up daily,",
  "Struggle makes you stronger,",
  "Stay true to your path,",
  "Never stop improving,",
  "Stay dedicated always,",
  "Build your future now,",
  "Hard work always pays,",
  "Stay focused and grind,",
  "Discipline changes everything,",
  "Stay strong no matter what,",
  "Success is built on daily discipline,",
  "Your future depends on your habits today,",
  "Keep pushing even when it hurts,",
  "Discipline creates consistency,",
  "Stay focused on your mission,",
  "Struggles are part of your growth,",
  "Keep your head up always,",
  "Success demands patience,",
  "Work hard, stay humble,",
  "Don’t let failure stop you,",

  "Keep moving no matter what,",
  "Your grind will pay off,",
  "Discipline beats motivation,",
  "Stay committed to your dreams,",
  "Success is not for the lazy,",
  "Push yourself every day,",
  "Stay strong in tough times,",
  "Growth comes from struggle,",
  "Focus on your journey,",
  "Hard work builds success,",

  "Keep going, don’t look back,",
  "Your effort defines your future,",
  "Stay consistent and win,",
  "Don’t quit before the miracle,",
  "Stay dedicated every day,",
  "Your mindset is everything,",
  "Success requires sacrifice,",
  "Stay focused, stay winning,",
  "Push harder than yesterday,",
  "Be stronger than your fears,",

  "Success is earned daily,",
  "Keep grinding in silence,",
  "Your struggle has purpose,",
  "Stay patient and strong,",
  "Discipline creates results,",
  "Never stop working hard,",
  "Stay focused on your goals,",
  "Success loves consistency,",
  "Push through the hard days,",
  "Keep your vision clear,",

  "Your habits shape your destiny,",
  "Stay committed no matter what,",
  "Success takes time and effort,",
  "Work hard for your dreams,",
  "Stay strong and keep going,",
  "Never give up easily,",
  "Push yourself beyond limits,",
  "Stay focused every single day,",
  "Success is not instant,",
  "Keep building your future,",

  "Discipline is your power,",
  "Stay consistent always,",
  "Your effort will pay off,",
  "Keep grinding daily,",
  "Stay strong through pain,",
  "Success requires hard work,",
  "Push forward no matter what,",
  "Stay dedicated to your goals,",
  "Your mindset creates success,",
  "Keep improving every day,",

  "Success is built step by step,",
  "Stay focused on progress,",
  "Never stop believing in yourself,",
  "Keep working in silence,",
  "Your time will come,",
  "Stay committed to the grind,",
  "Push harder every day,",
  "Success needs consistency,",
  "Stay strong and focused,",
  "Work hard and stay humble,",

  "Keep your dreams alive,",
  "Stay patient with success,",
  "Never quit on your goals,",
  "Push through every struggle,",
  "Stay focused and win,",
  "Success is built daily,",
  "Keep going no matter what,",
  "Stay disciplined always,",
  "Your grind defines you,",
  "Stay committed to greatness,",

  "Push beyond your comfort,",
  "Stay strong through everything,",
  "Success requires sacrifice,",
  "Keep building daily habits,",
  "Stay focused and determined,",
  "Never stop pushing forward,",
  "Your effort creates results,",
  "Stay consistent and grow,",
  "Success is a journey,",
  "Keep grinding every day,",
  "Love is not about perfection, it’s about connection,",
  "True love stays even when things get hard,",
  "Love is feeling safe in someone’s heart,",
  "Real love never gives up,",
  "Love is choosing someone every day,",
  "Love is deeper than words,",
  "Love is understanding without speaking,",
  "Love is not easy, but it’s worth it,",
  "Love is loyalty in action,",
  "Love is patience with feelings,",

  "Love is caring without limits,",
  "Love is being there always,",
  "Love is not about time, it’s about moments,",
  "Love is built on trust,",
  "Love is feeling at home with someone,",
  "Love is choosing peace over ego,",
  "Love is forgiving again and again,",
  "Love is growing together,",
  "Love is staying through storms,",
  "Love is more than just words,",

  "Love is emotional strength,",
  "Love is not perfect, but real,",
  "Love is protecting each other,",
  "Love is holding on tightly,",
  "Love is deeper than attraction,",
  "Love is a daily decision,",
  "Love is being honest always,",
  "Love is showing up every day,",
  "Love is not selfish,",
  "Love is full of sacrifice,",

  "Love is feeling understood,",
  "Love is soft but powerful,",
  "Love is choosing kindness,",
  "Love is never giving up,",
  "Love is emotional connection,",
  "Love is respect in every moment,",
  "Love is being patient,",
  "Love is accepting flaws,",
  "Love is growing through pain,",
  "Love is standing together,",

  "Love is not about winning,",
  "Love is about understanding,",
  "Love is listening deeply,",
  "Love is emotional support,",
  "Love is being real,",
  "Love is choosing each other,",
  "Love is calm in chaos,",
  "Love is being gentle,",
  "Love is emotional healing,",
  "Love is never fake,",

  "Love is giving without expecting,",
  "Love is being strong together,",
  "Love is loyalty during storms,",
  "Love is not about control,",
  "Love is emotional security,",
  "Love is staying committed,",
  "Love is deeper every day,",
  "Love is trust and honesty,",
  "Love is caring deeply,",
  "Love is never leaving,",

  "Love is being vulnerable,",
  "Love is emotional growth,",
  "Love is standing through pain,",
  "Love is choosing forgiveness,",
  "Love is soft but strong,",
  "Love is understanding silence,",
  "Love is holding hearts,",
  "Love is real connection,",
  "Love is not temporary,",
  "Love is forever feeling,",

  "Love is being present,",
  "Love is emotional peace,",
  "Love is never selfish,",
  "Love is supporting dreams,",
  "Love is deep connection,",
  "Love is caring always,",
  "Love is not about looks,",
  "Love is about feelings,",
  "Love is emotional truth,",
  "Love is never forced,",

  "Love is growing stronger,",
  "Love is choosing again,",
  "Love is feeling safe,",
  "Love is deep understanding,",
  "Love is sharing hearts,",
  "Love is being loyal,",
  "Love is calm and real,",
  "Love is emotional bond,",
  "Love is being there,",
  "Love is everything real,",
  "Stay focused and win,",
  "Your effort creates results,",
  "Keep grinding every day,",
  "Stay strong through struggles,",
  "Success needs discipline,",
  "Push harder every day,",
  "Stay committed to your path,",
  "Never stop chasing success,",
  "Keep your mindset strong,",
  "Stay patient always,",

  "Success takes hard work,",
  "Push forward no matter what,",
  "Stay consistent daily,",
  "Your grind will pay off,",
  "Keep your goals clear,",
  "Stay focused and determined,",
  "Success is built daily,",
  "Push beyond limits,",
  "Stay strong through pain,",
  "Never quit easily,",

  "Keep working silently,",
  "Stay committed to success,",
  "Push through hard times,",
  "Stay disciplined always,",
  "Your effort defines you,",
  "Keep improving daily,",
  "Stay focused on growth,",
  "Success loves consistency,",
  "Push yourself beyond fear,",
  "Stay strong every day,",

  "Keep your vision alive,",
  "Stay patient with results,",
  "Success requires sacrifice,",
  "Push forward always,",
  "Stay consistent and win,",
  "Never stop believing,",
  "Keep grinding with purpose,",
  "Stay focused on your goals,",
  "Success is a journey,",
  "Push harder every day,",

  "Stay committed to greatness,",
  "Your grind defines success,",
  "Keep working every day,",
  "Stay disciplined and strong,",
  "Success needs persistence,",
  "Push beyond your limits,",
  "Stay focused always,",
  "Never stop improving,",
  "Keep your mindset sharp,",
  "Stay strong and keep going,",
  "Love grows where effort is consistent,",
  "True love is built on daily habits,",
  "Love is showing up every day,",
  "Love is consistency, not words,",
  "Healthy love needs good habits,",
  "Love is built through small actions,",
  "Love grows with daily effort,",
  "Habits create strong love,",
  "Love is choosing effort daily,",
  "Love needs discipline to survive,",

  "Love is not random, it’s intentional,",
  "Love is daily care and respect,",
  "Love grows through consistency,",
  "Habits define your relationship,",
  "Love needs time and effort,",
  "Love is repeated actions,",
  "Love is consistency in behavior,",
  "Strong love comes from habits,",
  "Love is built step by step,",
  "Love requires daily attention,",

  "Love is not luck, it’s effort,",
  "Love is daily commitment,",
  "Love is choosing each other daily,",
  "Love grows with patience and habits,",
  "Love is built through routine care,",
  "Love needs discipline and trust,",
  "Love is consistency in actions,",
  "Love grows with good habits,",
  "Love is not just feelings,",
  "Love is actions repeated daily,",

  "Love is effort every single day,",
  "Love grows through small habits,",
  "Love needs consistent care,",
  "Love is daily emotional support,",
  "Love is built through patience,",
  "Love is consistent understanding,",
  "Love grows with discipline,",
  "Love is choosing love daily,",
  "Love is routine care,",
  "Love is built on loyalty habits,",

  "Love needs effort, not excuses,",
  "Love grows with daily respect,",
  "Love is showing love daily,",
  "Love is built on good behavior,",
  "Love grows through attention,",
  "Love is discipline in emotions,",
  "Love needs daily trust,",
  "Love is consistency in care,",
  "Love grows with effort,",
  "Love is habit and heart,",

  "Love is not temporary effort,",
  "Love is long-term consistency,",
  "Love grows with daily actions,",
  "Love is emotional discipline,",
  "Love needs regular attention,",
  "Love is repeated kindness,",
  "Love grows with patience daily,",
  "Love is built through trust habits,",
  "Love is daily understanding,",
  "Love needs effort always,",

  "Love is commitment in habits,",
  "Love grows through daily support,",
  "Love is not one-time effort,",
  "Love is consistency in feelings,",
  "Love grows with emotional habits,",
  "Love is showing care daily,",
  "Love is built through time,",
  "Love is daily connection,",
  "Love grows with effort and patience,",
  "Love is habit and consistency,",

  "Love is caring every day,",
  "Love grows through discipline,",
  "Love is routine affection,",
  "Love is daily emotional effort,",
  "Love grows with loyalty habits,",
  "Love is consistency in love,",
  "Love is repeated care,",
  "Love grows with trust daily,",
  "Love is habit of understanding,",
  "Love is built through effort daily,",

  "Love is not just feeling,",
  "Love is daily practice,",
  "Love grows with constant effort,",
  "Love is routine kindness,",
  "Love is discipline in caring,",
  "Love grows with patience and trust,",
  "Love is consistent love,",
  "Love is daily commitment,",
  "Love grows stronger daily,",
  "Love is built with habits,",
  "Love grows stronger with consistency,",
  "Love is daily effort and patience,",
  "Habits build a lasting love,",
  "Love is choosing care every day,",
  "Love is consistency in small things,",
  "Love grows through repeated kindness,",
  "Love is discipline in emotions,",
  "Love is daily connection and trust,",
  "Love is built through habits,",
  "Love is effort that never stops,",

  "Love is routine understanding,",
  "Love grows with constant attention,",
  "Love is daily emotional support,",
  "Love is consistency in care,",
  "Love is patience in actions,",
  "Love is showing up always,",
  "Love grows through daily effort,",
  "Love is habits of respect,",
  "Love is repeated love actions,",
  "Love is built with time and effort,",

  "Love is not random, it’s built,",
  "Love is daily loyalty,",
  "Love is discipline in love,",
  "Love grows through habits,",
  "Love is constant effort,",
  "Love is daily presence,",
  "Love is consistent affection,",
  "Love grows with patience,",
  "Love is emotional discipline,",
  "Love is routine care,",

  "Love is built on daily choices,",
  "Love grows through commitment,",
  "Love is habits of kindness,",
  "Love is repeated effort,",
  "Love is daily understanding,",
  "Love is consistent support,",
  "Love is built through trust,",
  "Love grows with time,",
  "Love is daily attention,",
  "Love is emotional consistency,",

  "Love is choosing effort,",
  "Love grows with discipline,",
  "Love is routine loyalty,",
  "Love is repeated care,",
  "Love is daily affection,",
  "Love grows through patience,",
  "Love is habits of trust,",
  "Love is constant connection,",
  "Love is daily respect,",
  "Love is built step by step,",

  "Love is emotional effort,",
  "Love grows with daily actions,",
  "Love is consistent love,",
  "Love is routine understanding,",
  "Love is habits of support,",
  "Love grows through care,",
  "Love is daily kindness,",
  "Love is discipline in feelings,",
  "Love is built through effort,",
  "Love is constant presence,",

  "Love is repeated patience,",
  "Love grows with loyalty,",
  "Love is daily commitment,",
  "Love is habits of connection,",
  "Love is consistent attention,",
  "Love is built with trust,",
  "Love grows through daily effort,",
  "Love is routine emotional care,",
  "Love is discipline in actions,",
  "Love is constant affection,",

  "Love is built on habits,",
  "Love grows with consistency,",
  "Love is daily emotional growth,",
  "Love is repeated connection,",
  "Love is habits of love,",
  "Love is constant care,",
  "Love grows with time and effort,",
  "Love is daily support,",
  "Love is discipline in love,",
  "Love is routine trust,",
  "Love is constant effort,",
  "Love grows with daily consistency,",
  "Love is habits of loyalty,",
  "Love is routine affection,",
  "Love is daily kindness,",
  "Love grows through patience,",
  "Love is consistent care,",
  "Love is repeated connection,",
  "Love is built through effort,",
  "Love is emotional discipline,",

  "Love is daily support,",
  "Love grows with trust,",
  "Love is habits of love,",
  "Love is routine care,",
  "Love is consistent effort,",
  "Love grows through time,",
  "Love is daily attention,",
  "Love is repeated kindness,",
  "Love is built through discipline,",
  "Love is emotional connection,",

  "Love is constant presence,",
  "Love grows with daily actions,",
  "Love is habits of patience,",
  "Love is routine loyalty,",
  "Love is consistent affection,",
  "Love grows through care,",
  "Love is daily respect,",
  "Love is repeated effort,",
  "Love is built through trust,",
  "Love is discipline in love,",

  "Love is daily emotional growth,",
  "Love grows with consistency,",
  "Love is habits of support,",
  "Love is routine understanding,",
  "Love is consistent love,",
  "Love grows through patience,",
  "Love is daily connection,",
  "Love is repeated affection,",
  "Love is built through effort,",
  "Love is emotional discipline,",
  "Success begins with discipline,",
  "Stay committed to your grind,",
  "Push forward no matter what,",
  "Keep your mindset strong,",
  "Stay focused on your path,",
  "Success is earned daily,",
  "Never stop pushing limits,",
  "Stay patient and consistent,",
  "Your effort defines success,",
  "Keep grinding with purpose,",

  "Stay strong through struggles,",
  "Push harder every moment,",
  "Success loves dedication,",
  "Keep building daily habits,",
  "Stay focused and grow,",
  "Never quit on your dreams,",
  "Push beyond your fears,",
  "Stay committed always,",
  "Your mindset creates reality,",
  "Keep moving forward,",

  "Stay hungry and focused,",
  "Success takes sacrifice,",
  "Push yourself daily,",
  "Stay disciplined and win,",
  "Never stop improving,",
  "Keep your vision strong,",
  "Stay patient with results,",
  "Success is not instant,",
  "Push through hard times,",
  "Stay committed to growth,",

  "Keep working silently,",
  "Stay focused on success,",
  "Your grind will pay off,",
  "Push beyond limits,",
  "Stay strong always,",
  "Never give up easily,",
  "Keep your goals alive,",
  "Stay consistent daily,",
  "Success needs effort,",
  "Push forward daily,",

  "Stay disciplined and focused,",
  "Your effort builds success,",
  "Keep grinding every day,",
  "Stay patient and strong,",
  "Success requires persistence,",
  "Push yourself every day,",
  "Stay committed to greatness,",
  "Never stop chasing goals,",
  "Keep your mindset sharp,",
  "Stay focused and determined,",

  "Push beyond your limits,",
  "Stay consistent and grow,",
  "Success is built daily,",
  "Keep working hard,",
  "Stay strong through pain,",
  "Never quit on success,",
  "Push forward always,",
  "Stay committed daily,",
  "Your grind defines you,",
  "Keep improving every day,",

  "Stay focused on your mission,",
  "Success comes with effort,",
  "Push harder than yesterday,",
  "Stay disciplined always,",
  "Never stop growing,",
  "Keep your vision alive,",
  "Stay patient and focused,",
  "Success is a process,",
  "Push through every struggle,",
  "Stay strong no matter what,",

  "Keep grinding silently,",
  "Stay committed to your dreams,",
  "Success needs consistency,",
  "Push beyond fear,",
  "Stay focused and rise,",
  "Never stop pushing,",
  "Keep working daily,",
  "Stay dedicated always,",
  "Success is built step by step,",
  "Push yourself beyond comfort,",
];

const { width } = Dimensions.get("window");

export default function HomeScreen() {
  const flatListRef = useRef<FlatList>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const router = useRouter();
  const { darkMode } = useAppTheme();
  const [currentQuotes, setCurrentQuotes] = useState([quotes[0], quotes[1]]);
  const [isNew, setIsNew] = useState([false, false]);

  const handleLogout = async () => {
    try {
      const { error } = await getSupabaseClient().auth.signOut();
      if (error) throw error;
    } catch (error) {
      Alert.alert("Error", "Sikuweza kuondoka (logout)");
    }
  };

  useEffect(() => {
    const interval = setInterval(() => {
      setActiveIndex((prev) => {
        const nextIndex = (prev + 1) % inspirationImages.length;
        setTimeout(() => {
          flatListRef.current?.scrollToOffset({
            offset: nextIndex * (width - 40),
            animated: true,
          });
        }, 50);
        return nextIndex;
      });
    }, 4000);

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const loadQuotes = async () => {
      try {
        const lastUpdate = await AsyncStorage.getItem("lastQuoteUpdate");
        const currentIndexStr = await AsyncStorage.getItem("currentQuoteIndex");
        const now = Date.now();
        let index = currentIndexStr ? parseInt(currentIndexStr) : 0;
        let newFlag = false;

        if (lastUpdate) {
          const timeDiff = now - parseInt(lastUpdate);
          const oneMinute = 1 * 60 * 1000;
          const threeMinutes = 3 * 60 * 1000;

          if (timeDiff >= threeMinutes) {
            newFlag = true;
            // Keep current quote but mark as "New" after 3 mins of inactivity
          } else if (timeDiff >= oneMinute) {
            index = (index + 2) % quotes.length;
            await AsyncStorage.setItem("currentQuoteIndex", index.toString());
            await AsyncStorage.setItem("lastQuoteUpdate", now.toString());
            newFlag = true;
          }
        } else {
          await AsyncStorage.setItem("lastQuoteUpdate", now.toString());
          await AsyncStorage.setItem("currentQuoteIndex", index.toString());
        }

        setCurrentQuotes([
          quotes[index % quotes.length],
          quotes[(index + 1) % quotes.length],
        ]);
        setIsNew([newFlag, newFlag]);
      } catch (error) {
        console.error("Error loading quotes:", error);
      }
    };

    loadQuotes();

    // Check every 10 seconds for updates
    const quoteInterval = setInterval(loadQuotes, 10000);

    return () => clearInterval(quoteInterval);
  }, []);

  const handleMomentumScrollEnd = (
    event: NativeSyntheticEvent<NativeScrollEvent>,
  ) => {
    const contentOffsetX = event.nativeEvent.contentOffset.x;
    const currentIndex = Math.round(contentOffsetX / (width - 40));
    setActiveIndex(currentIndex);
  };

  return (
    <ScrollView
      style={[styles.container, darkMode && styles.containerDark]}
      contentContainerStyle={[styles.contentContainer, darkMode && styles.contentContainerDark]}
    >
      <View style={styles.headerContainer}>
        <Image
          source={{
            uri: "https://i.ibb.co/P303cC8/Chat-GPT-Image-May-15-2026-01-55-43-PM.png",
          }}
          style={styles.headerImage}
        />
        <View style={styles.header}>
          <View style={styles.topRow}>
            <ThemedText style={[styles.logo, darkMode && styles.logoDark]}>SikioChart</ThemedText>
            <TouchableOpacity onPress={handleLogout}>
              <MaterialIcons name="logout" size={24} color={darkMode ? "#fff" : "#000"} />
            </TouchableOpacity>
          </View>
          <ThemedText style={[styles.subheading, darkMode && styles.subheadingDark]}>
            Your relationship wellness companion
          </ThemedText>
        </View>
      </View>

      <ThemedView style={[styles.liveCard, darkMode && styles.liveCardDark]}>
        <View style={styles.liveContent}>
          <ThemedText style={[styles.liveBadge, darkMode && styles.liveBadgeDark]}>
            SIKIO-CHART CONNECTS YOU WITH DOCTORS WORLDWIDE
          </ThemedText>
          <ThemedText style={[styles.liveText, darkMode && styles.liveTextDark]}>
            Find professional health guidance and support wherever you are.
          </ThemedText>
        </View>
        <Image
          source={{
            uri: "https://i.ibb.co/P303cC8/Chat-GPT-Image-May-15-2026-01-55-43-PM.png",
          }}
          style={styles.coachAvatar}
        />
      </ThemedView>

      <View style={styles.row}>
        <ThemedView style={[styles.optionBox, darkMode && styles.optionBoxDark]}>
          <ThemedText style={styles.optionEmoji}>❤️</ThemedText>
          <ThemedText type="default">
            Relationship Advice
          </ThemedText>
          <ThemedText style={[styles.optionSubText, darkMode && styles.optionSubTextDark]}>
            Get tips & guidance
          </ThemedText>
        </ThemedView>

        <ThemedView style={[styles.optionBox, darkMode && styles.optionBoxDark]}>
          <ThemedText style={styles.optionEmoji}>😊</ThemedText>
          <ThemedText type="default">
            Emotional Support
          </ThemedText>
          <ThemedText style={[styles.optionSubText, darkMode && styles.optionSubTextDark]}>
            Manage your emotions
          </ThemedText>
        </ThemedView>
      </View>

      <View style={styles.quoteSection}>
        <ThemedText type="subtitle" style={[styles.quoteTitle, darkMode && styles.quoteTitleDark]}>
          Daily Quotes
        </ThemedText>
        <View style={styles.quotesContainer}>
          <ThemedView
            style={[styles.quoteCard, darkMode && styles.quoteCardDark, isNew[0] && styles.newQuoteCard]}
          >
            <ThemedText style={[styles.quoteText, darkMode && styles.quoteTextDark]}>
              {`"${currentQuotes[0]}"`}
            </ThemedText>
            {isNew[0] && <ThemedText style={styles.newLabel}>New</ThemedText>}
          </ThemedView>
          <ThemedView
            style={[styles.quoteCard, darkMode && styles.quoteCardDark, isNew[1] && styles.newQuoteCard]}
          >
            <ThemedText style={[styles.quoteText, darkMode && styles.quoteTextDark]}>
              {`"${currentQuotes[1]}"`}
            </ThemedText>
            {isNew[1] && <ThemedText style={styles.newLabel}>New</ThemedText>}
          </ThemedView>
        </View>
      </View>

      <ThemedText type="subtitle" style={[styles.sectionTitle, darkMode && styles.sectionTitleDark]}>
        Daily Inspirations
      </ThemedText>
      <View style={styles.carouselContainer}>
        <FlatList
          ref={flatListRef}
          data={inspirationImages}
          renderItem={({ item }) => (
            <View style={styles.carouselCard}>
              <Image source={{ uri: item.uri }} style={styles.carouselImage} />
            </View>
          )}
          keyExtractor={(item) => item.id}
          horizontal
          pagingEnabled
          scrollEventThrottle={16}
          onMomentumScrollEnd={handleMomentumScrollEnd}
          showsHorizontalScrollIndicator={false}
          scrollEnabled={true}
          nestedScrollEnabled={true}
          decelerationRate="fast"
        />
        <View style={styles.dotsContainer}>
          {inspirationImages.map((_, index) => (
            <View
              key={index}
              style={[
                styles.dot,
                {
                  backgroundColor: activeIndex === index ? "#ff4e8a" : "#ddd",
                  width: activeIndex === index ? 24 : 8,
                },
              ]}
            />
          ))}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f5f5f5" },
  containerDark: { backgroundColor: "#111827" },
  contentContainer: { paddingBottom: 40 },
  contentContainerDark: { backgroundColor: "#111827" },
  headerContainer: {
    position: "relative",
    height: 220,
    marginBottom: 0,
  },
  headerImage: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: "100%",
    height: "100%",
  },
  header: {
    padding: 30,
    paddingTop: 60,
    position: "relative",
    zIndex: 1,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  logo: {
    fontSize: 28,
    color: "#000",
    fontWeight: "bold",
    textShadowColor: "rgba(255,255,255,0.3)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  logoDark: {
    color: "#fff",
    textShadowColor: "rgba(0,0,0,0.35)",
  },
  badgeSpace: {
    width: 32,
    height: 32,
  },
  badge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { fontWeight: "bold", color: "#ff4e8a" },
  subheading: {
    color: "#000",
    opacity: 0.9,
    marginTop: 6,
    fontSize: 14,
    textShadowColor: "rgba(255,255,255,0.2)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  subheadingDark: {
    color: "#f3f4f6",
    textShadowColor: "rgba(0,0,0,0.2)",
  },
  liveCard: {
    marginHorizontal: 20,
    marginTop: -30,
    padding: 20,
    borderRadius: 25,
    flexDirection: "row",
    backgroundColor: "#fff",
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowRadius: 15,
    elevation: 6,
  },
  liveCardDark: {
    backgroundColor: "#1f2937",
    shadowColor: "#000",
  },
  liveContent: { flex: 1, justifyContent: "center" },
  liveBadge: {
    color: "#ff4e8a",
    fontWeight: "bold",
    fontSize: 13,
    marginBottom: 12,
    letterSpacing: 0.5,
  },
  liveBadgeDark: {
    color: "#f9a8d4",
  },
  coachName: { fontSize: 18, marginBottom: 14, display: "none" },
  liveText: {
    color: "#4b5563",
    lineHeight: 22,
    fontSize: 14,
  },
  liveTextDark: {
    color: "#d1d5db",
  },
  coachAvatar: {
    width: 90,
    height: 90,
    borderRadius: 45,
    marginLeft: 12,
    borderWidth: 3,
    borderColor: "#ff4e8a",
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginHorizontal: 20,
    marginTop: 20,
    gap: 15,
    marginBottom: 10,
  },
  optionBox: {
    flex: 1,
    padding: 18,
    borderRadius: 22,
    backgroundColor: "#fff4f8",
    alignItems: "center",
    justifyContent: "center",
    minHeight: 130,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 2,
  },
  optionBoxDark: {
    backgroundColor: "#1f2937",
  },
  optionEmoji: { fontSize: 32, marginBottom: 12 },
  optionTitle: { color: "#000", fontSize: 14, fontWeight: "700" },
  optionSubText: {
    fontSize: 12,
    opacity: 0.9,
    marginTop: 8,
    textAlign: "center",
    color: "#000",
  },
  optionSubTextDark: {
    color: "#d1d5db",
  },
  sectionTitle: {
    marginHorizontal: 20,
    marginTop: 26,
    marginBottom: 12,
    fontWeight: "600",
    color: "#333",
  },
  sectionTitleDark: {
    color: "#f3f4f6",
  },
  carouselContainer: {
    height: 280,
    marginHorizontal: 20,
    marginBottom: 20,
    borderRadius: 24,
    overflow: "hidden",
    backgroundColor: "#e8e8e8",
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  carouselCard: {
    width: width - 40,
    height: 280,
    borderRadius: 24,
    overflow: "hidden",
    backgroundColor: "#e8e8e8",
  },
  carouselImage: {
    width: "100%",
    height: "100%",
    resizeMode: "cover",
  },
  dotsContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 14,
    gap: 8,
    backgroundColor: "#f5f5f5",
  },
  dot: {
    height: 8,
    borderRadius: 4,
  },
  quoteSection: {
    marginVertical: 20,
    marginHorizontal: 20,
    paddingVertical: 10,
  },
  quoteTitle: {
    marginBottom: 12,
    fontWeight: "600",
    color: "#333",
  },
  quoteTitleDark: {
    color: "#f3f4f6",
  },
  quotesContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
    marginHorizontal: 20,
  },
  quoteCard: {
    backgroundColor: "#fff5f8",
    padding: 16,
    borderRadius: 16,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
    width: "48%",
    minHeight: 110,
    justifyContent: "center",
  },
  quoteCardDark: {
    backgroundColor: "#1f2937",
  },
  newQuoteCard: {
    borderWidth: 2.5,
    borderColor: "#ff4e8a",
    backgroundColor: "#fffbfd",
    shadowColor: "#ff4e8a",
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  quoteText: {
    fontSize: 14,
    lineHeight: 22,
    textAlign: "center",
    fontStyle: "italic",
    color: "#555",
  },
  quoteTextDark: {
    color: "#e5e7eb",
  },
  newLabel: {
    position: "absolute",
    top: 8,
    right: 8,
    backgroundColor: "#ff4e8a",
    color: "#fff",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    fontSize: 11,
    fontWeight: "bold",
    shadowColor: "#ff4e8a",
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
});
