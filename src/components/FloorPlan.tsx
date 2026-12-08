import { Pressable, Text, View } from "react-native";
import { capacity } from "../data/bookings";
import { colors, u } from "./ui";

export function FloorPlan({
  occupied,
  selected,
  disabled,
  onSelect,
}: {
  occupied: number[];
  selected?: number;
  disabled?: boolean;
  onSelect?: (table: number) => void;
}) {
  return (
    <View
      style={{
        backgroundColor: "#F2F5FB",
        padding: 12,
        borderRadius: 16,
        gap: 12,
      }}
    >
      <Text style={[u.muted, { textAlign: "center" }]}>Окна</Text>
      {[
        [1, 2],
        [3, 4],
        [5, 6],
      ].map(([left, right]) => (
        <View key={left} style={{ flexDirection: "row", gap: 22 }}>
          {[left, right].map((id) => {
            const taken = occupied.includes(id);
            const active = selected === id && !taken;
            const label = taken ? "Занят" : "Свободен";
            return (
              <Pressable
                key={id}
                accessibilityRole={onSelect ? "button" : undefined}
                accessibilityLabel={`Столик №${id}, мест: ${capacity[id]}. ${label}`}
                accessibilityState={{
                  disabled: taken || disabled,
                  selected: active,
                }}
                disabled={taken || disabled || !onSelect}
                onPress={() => onSelect?.(id)}
                style={{
                  flex: 1,
                  minHeight: 75,
                  justifyContent: "center",
                  alignItems: "center",
                  borderRadius: id < 3 ? 32 : 14,
                  borderWidth: 2,
                  borderColor: taken
                    ? "#D85170"
                    : active
                      ? colors.accent
                      : "#81A4E8",
                  backgroundColor: taken
                    ? "#FCE6ED"
                    : active
                      ? "#DCE9FF"
                      : "#FFFFFF",
                }}
              >
                <Text style={u.heading}>
                  №{id} · {capacity[id]} мест
                </Text>
                <Text style={u.muted}>{active ? "Выбран" : label}</Text>
              </Pressable>
            );
          })}
        </View>
      ))}
      <Text style={[u.muted, { textAlign: "center" }]}>
        Вход · стойка заказа
      </Text>
    </View>
  );
}
