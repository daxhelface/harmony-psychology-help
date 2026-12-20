import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { StyleSheet, TouchableOpacity } from "react-native";

import { ThemedText } from "@/components/themed-text";

export function ChatAudioPlayer({
  uri,
  darkMode = false,
}: {
  uri: string;
  darkMode?: boolean;
}) {
  const player = useAudioPlayer(uri, { updateInterval: 1000 });
  const status = useAudioPlayerStatus(player);
  const duration = Number.isFinite(status.duration)
    ? Math.round(status.duration)
    : 0;

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={status.playing ? "Pause voice note" : "Play voice note"}
      style={[styles.player, darkMode && styles.playerDark]}
      onPress={() => {
        if (status.playing) {
          player.pause();
        } else {
          player.play();
        }
      }}
    >
      <MaterialIcons
        name={status.playing ? "pause-circle-filled" : "play-circle-filled"}
        size={34}
        color="#ff4e8a"
      />
      <ThemedText style={darkMode && styles.textDark}>
        {status.playing ? "Playing voice note" : "Play voice note"}
      </ThemedText>
      {duration > 0 && (
        <ThemedText style={[styles.duration, darkMode && styles.textDark]}>
          {Math.floor(duration / 60)}:{String(duration % 60).padStart(2, "0")}
        </ThemedText>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  player: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minWidth: 180,
    paddingVertical: 6,
  },
  playerDark: {
    backgroundColor: "#1f2937",
  },
  textDark: {
    color: "#f3f4f6",
  },
  duration: {
    marginLeft: "auto",
    opacity: 0.7,
  },
});
