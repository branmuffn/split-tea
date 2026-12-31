type Failed = { code?: string; message: string } | null;
type Insert<Row> = (rows: (Row & { client_id?: string })[]) => PromiseLike<{ error: Failed }>;

// The form gives a payment its own number, so the same one sent twice (the answer got lost) is stored once, like expenses.
// Until the database has that column (migration 20261231100000) it is stored without the number, as before.
export async function insertPayments<Row extends object>(insert: Insert<Row>, rows: Row[], clientId: string | null): Promise<Failed> {
  if (!clientId || rows.length !== 1) return (await insert(rows)).error;
  const { error } = await insert([{ ...rows[0], client_id: clientId }]);
  if (error?.code === "23505" && error.message.includes("client_id")) return null; // stored before
  if (error?.code === "PGRST204" || error?.code === "42703") return (await insert(rows)).error;
  return error;
}
