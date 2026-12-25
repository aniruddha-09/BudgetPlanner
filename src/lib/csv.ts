export type CsvTransaction = {
  date: string;
  type: string;
  category: string;
  amount: number;
  note: string | null;
};

function escapeCsv(value: string): string {
  if (/[",\n]/.test(value)) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

export function transactionsToCsv(rows: CsvTransaction[]): string {
  const header = ["Date", "Type", "Category", "Amount", "Note"];
  const lines = [
    header.join(","),
    ...rows.map((row) =>
      [
        escapeCsv(row.date),
        escapeCsv(row.type),
        escapeCsv(row.category),
        row.amount.toFixed(2),
        escapeCsv(row.note ?? ""),
      ].join(","),
    ),
  ];
  return `${lines.join("\n")}\n`;
}
