/** Quotes a cell, and stops a spreadsheet from running text such as "=1+1" as a formula. */
function cell(value: string | number) {
  const text = typeof value === "string" && /^[=+\-@\t\r]/.test(value) ? `'${value}` : String(value);
  return `"${text.replaceAll('"', '""')}"`;
}

/** Saves rows as a CSV file. The leading mark makes Excel read it as UTF-8. */
export function downloadCsv(name: string, rows: (string | number)[][]) {
  const text = "\uFEFF" + rows.map((row) => row.map(cell).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
