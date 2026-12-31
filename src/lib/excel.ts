import read from 'read-excel-file/browser';
import write from 'write-excel-file/browser';
import { readLists, rowsFor, type Entry, type Hours, type SheetData } from './hours';

/** Reads the person's own workbook. It never leaves the browser, and only the lists are kept from it. */
export async function listsFrom(file: File) {
  let sheets: SheetData[];
  try {
    sheets = (await read(file)) as SheetData[];
  } catch {
    return 'I could not open that. It has to be an Excel file ending in .xlsx.';
  }
  return readLists(sheets);
}

const WIDTHS = [6, 56, 12, 11, 34, 18, 13, 11, 47, 37, 11, 14, 20];

/** The entries as an Excel file, laid out like the original: real dates, real numbers, and the same headings. */
export async function excelFrom(h: Hours, entries: Entry[]): Promise<Blob> {
  const heading = { fontWeight: 'bold', wrap: true, alignVertical: 'center', backgroundColor: '#E4E4D4' } as const;
  const top = { alignVertical: 'top' } as const;
  const rows = rowsFor(h, entries).map((row) =>
    row.map((value, column) => {
      if (value === '') return null;
      if (value instanceof Date) return { value, type: Date, format: 'yyyy/m/d', ...top };
      if (typeof value === 'number') return { value, type: Number, ...(column === 10 && { format: '0.00"h"' }), ...top };
      return { value, type: String, wrap: column === 8 || column === 9, ...top };
    }),
  );
  return write([h.lists!.headings.map((value) => ({ value, type: String, ...heading })), ...rows], {
    sheet: h.lists!.sheet.slice(0, 31),
    columns: WIDTHS.map((width) => ({ width })),
    stickyRowsCount: 1,
  }).toBlob();
}
