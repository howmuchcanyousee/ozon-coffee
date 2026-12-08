import type { SQLiteDatabase } from "expo-sqlite";
export type Booking = {
  id: number;
  owner: string;
  starts_at: string;
  ends_at: string;
  table_no: number;
  guests: number;
  state: string;
  note: string;
};
export type BookingInput = {
  startsAt: string;
  table: number;
  guests: number;
  note: string;
  token: string;
};
export const capacity: Record<number, number> = {
  1: 2,
  2: 2,
  3: 4,
  4: 4,
  5: 6,
  6: 6,
};
export const bookings = (db: SQLiteDatabase, owner: string) =>
  db.getAllAsync<Booking>(
    "SELECT * FROM mobile_booking WHERE owner=? ORDER BY starts_at DESC",
    owner,
  );
export const bookingDurationMs = 2 * 60 * 60 * 1000;
const overlap = "state='active' AND starts_at<? AND ends_at>?";

export async function occupiedTables(db: SQLiteDatabase, startsAt: Date) {
  const end = new Date(startsAt.getTime() + bookingDurationMs);
  const rows = await db.getAllAsync<{ table_no: number }>(
    `SELECT DISTINCT table_no FROM mobile_booking WHERE ${overlap}`,
    end.toISOString(),
    startsAt.toISOString(),
  );
  return rows.map(({ table_no }) => table_no);
}

const adminSession = `EXISTS (
  SELECT 1 FROM mobile_settings s JOIN mobile_account a ON s.value=CAST(a.id AS TEXT)
  WHERE s.key='session' AND a.role='admin'
)`;

export const managedBookings = (db: SQLiteDatabase, now = new Date()) =>
  db.getAllAsync<Booking & { customer: string }>(
    `SELECT b.*, a.name customer FROM mobile_booking b JOIN mobile_account a
     ON b.owner='user:' || a.id
     WHERE b.state='active' AND b.ends_at>? AND ${adminSession}
     ORDER BY b.starts_at, b.table_no`,
    now.toISOString(),
  );

export async function releaseBooking(db: SQLiteDatabase, id: number) {
  const result = await db.runAsync(
    `UPDATE mobile_booking SET state='cancelled'
     WHERE id=? AND state='active' AND ends_at>? AND ${adminSession}`,
    id,
    new Date().toISOString(),
  );
  if (!result.changes) throw new Error("Бронь недоступна для снятия.");
}

export async function createBooking(
  db: SQLiteDatabase,
  owner: string,
  input: BookingInput,
) {
  if (
    !/^user:\d+$/.test(owner) ||
    !(await db.getFirstAsync(
      "SELECT id FROM mobile_account WHERE id=?",
      Number(owner.slice(5)),
    ))
  )
    throw new Error("Войдите в аккаунт для бронирования.");
  const start = new Date(input.startsAt);
  const time = start.getTime();
  const end = new Date(time + bookingDurationMs);
  if (
    !Number.isFinite(time) ||
    time < Date.now() + 15 * 60000 ||
    time > Date.now() + 90 * 86400000
  )
    throw new Error(
      "Выберите время минимум через 15 минут и не более чем через 90 дней.",
    );
  if (
    start.getHours() < 8 ||
    start.getHours() > 20 ||
    ![0, 30].includes(start.getMinutes()) ||
    (start.getHours() === 20 && start.getMinutes() > 0)
  )
    throw new Error("Бронирование доступно с 08:00 до 20:00, на два часа.");
  if (
    !capacity[input.table] ||
    !Number.isInteger(input.guests) ||
    input.guests < 1 ||
    input.guests > capacity[input.table]
  )
    throw new Error("Проверьте столик и количество гостей.");
  if (input.note.length > 200 || !input.token)
    throw new Error("Проверьте пожелания к бронированию.");
  let id = 0;
  await db.withExclusiveTransactionAsync(async (tx) => {
    const existing = await tx.getFirstAsync<{ id: number }>(
      "SELECT id FROM mobile_booking WHERE token=? AND owner=?",
      input.token,
      owner,
    );
    if (existing) {
      id = existing.id;
      return;
    }
    const conflict = await tx.getFirstAsync(
      `SELECT id FROM mobile_booking WHERE table_no=? AND ${overlap}`,
      input.table,
      end.toISOString(),
      start.toISOString(),
    );
    if (conflict)
      throw new Error(
        "Этот столик уже занят в выбранное время. Выберите другой столик или время.",
      );
    const result = await tx.runAsync(
      "INSERT INTO mobile_booking(owner,starts_at,ends_at,table_no,guests,note,token) VALUES(?,?,?,?,?,?,?)",
      owner,
      start.toISOString(),
      end.toISOString(),
      input.table,
      input.guests,
      input.note.trim(),
      input.token,
    );
    id = result.lastInsertRowId;
  });
  return id;
}
export async function cancelBooking(
  db: SQLiteDatabase,
  owner: string,
  id: number,
) {
  const result = await db.runAsync(
    "UPDATE mobile_booking SET state='cancelled' WHERE id=? AND owner=? AND state='active' AND starts_at>?",
    id,
    owner,
    new Date().toISOString(),
  );
  if (!result.changes) throw new Error("Эту бронь уже нельзя отменить.");
}
