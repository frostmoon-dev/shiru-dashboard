import read from 'read-excel-file/browser';
import write from 'write-excel-file/browser';
import { listsOf, readLists, rowsFor, type Entry, type Hours, type SheetData } from './hours';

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

/** The entries as an Excel file, laid out like the original: the same headings, real dates, and plain numbers with no look of their own. */
export async function excelFrom(h: Hours, entries: Entry[]): Promise<Blob> {
  const heading = { fontWeight: 'bold', wrap: true, alignVertical: 'center', backgroundColor: '#E4E4D4' } as const;
  const rows = rowsFor(h, entries).map((row) =>
    row.map((value) => {
      if (value === '') return null;
      if (value instanceof Date) return { value, type: Date, format: 'yyyy/m/d' };
      return typeof value === 'number' ? { value, type: Number } : { value, type: String };
    }),
  );
  return write([listsOf(h).headings.map((value) => ({ value, type: String, ...heading })), ...rows], {
    sheet: listsOf(h).sheet.slice(0, 31),
    columns: WIDTHS.map((width) => ({ width })),
    stickyRowsCount: 1,
  }).toBlob();
}
