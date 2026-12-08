import { useState } from "react";
import { Alert, Text, TextInput } from "react-native";
import { Button, Card, Screen, Tabs, colors, u } from "../components/ui";
import { FloorPlan } from "../components/FloorPlan";
import { useShop } from "../store/ShopProvider";

export default function BookingAdmin() {
  const shop = useShop();
  const [day, setDay] = useState("");
  const [key, setKey] = useState("");
  const canActivate = !!process.env.EXPO_PUBLIC_BOOKING_ADMIN_KEY_HASH;
  const dayLabel = (iso: string) => new Date(iso).toLocaleDateString("ru-RU");
  const dates = [...new Set(shop.managed.map((b) => dayLabel(b.starts_at)))];
  const selectedDay = dates.includes(day) ? day : "";
  const visible = selectedDay
    ? shop.managed.filter((b) => dayLabel(b.starts_at) === selectedDay)
    : shop.managed;

  return (
    <Screen
      title="Управление бронями"
      subtitle="Действующие брони на этом устройстве"
    >
      {!shop.ready ? (
        <Text style={u.muted}>Загружаем профиль…</Text>
      ) : shop.user?.role !== "admin" ? (
        <Card>
          <Text style={u.text}>
            Доступ к броням есть только у администратора.
          </Text>
          {canActivate && shop.user && (
            <>
              <TextInput
                accessibilityLabel="Ключ администратора"
                placeholder="Ключ администратора"
                placeholderTextColor={colors.muted}
                style={u.input}
                autoCapitalize="none"
                autoCorrect={false}
                secureTextEntry
                value={key}
                onChangeText={setKey}
              />
              <Button
                title="Активировать доступ"
                disabled={!key.trim() || shop.busy}
                onPress={async () => {
                  if (await shop.activateAdmin(key)) setKey("");
                }}
              />
            </>
          )}
        </Card>
      ) : (
        <>
          <Card>
            <Text style={u.heading}>Столики с действующими бронями</Text>
            <Tabs
              options={[
                ["", "Все даты"],
                ...dates.map((d): [string, string] => [d, d]),
              ]}
              value={selectedDay}
              onChange={setDay}
            />
            <FloorPlan occupied={visible.map((b) => b.table_no)} />
          </Card>
          {!visible.length && (
            <Text style={u.muted}>На выбранные даты броней нет.</Text>
          )}
          {visible.map((b) => (
            <Card key={b.id}>
              <Text style={u.heading}>
                Столик №{b.table_no} · бронь №{b.id}
              </Text>
              <Text style={u.text}>
                {b.customer} · гостей: {b.guests}
              </Text>
              <Text style={u.text}>
                {new Date(b.starts_at).toLocaleString("ru-RU")} –{" "}
                {new Date(b.ends_at).toLocaleTimeString("ru-RU", {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </Text>
              {!!b.note && <Text style={u.muted}>{b.note}</Text>}
              <Button
                title="Снять бронь"
                secondary
                disabled={shop.busy}
                onPress={() =>
                  Alert.alert(
                    "Снять бронь?",
                    `Столик №${b.table_no} освободится на это время.`,
                    [
                      { text: "Оставить", style: "cancel" },
                      {
                        text: "Снять бронь",
                        style: "destructive",
                        onPress: () => shop.releaseBooking(b.id),
                      },
                    ],
                  )
                }
              />
            </Card>
          ))}
        </>
      )}
    </Screen>
  );
}
