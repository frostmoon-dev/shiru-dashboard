// A made-up timesheet workbook with the shape of the real one: same sheets and columns, none of its contents.
import write from 'write-excel-file/node';

const head = ['No', 'Category\n(Option)', 'System\n(Option)', 'System\n(Displayed)', 'Worker', 'Requester', 'Date', 'Ticket', 'Task', 'Result', 'Hours', 'Region', 'Code'];
const pad = (n) => Array(n).fill(null);
export const book = (more = {}) => {
  const sheets = {
    Work: [[...head, ...pad(9)], [...pad(20), 'X100 ', 'North'], [...pad(20), 'X200', 'Asia'], [...pad(20), 'X300', 'South'], ['old row', ...pad(19), null, null]],
    'Target System': [['No', 'a', 'b', 'c', 'd'], [null, null, null, null, 'note'], [1, 'Lamp', '1:Lamp', null, 'Lamp'], [2, 'Kite', '2:Kite', null, 'KT']],
    list: [['Category'], ['(1) Questions'], ['(2) Changes to things that are long to read, and that go on for a while (*1)'], ['(3) Regular meetings'], ['(4) Other meetings'], ['(5) Other (anything else)'], [null], ['Not an option']],
    人員一覧: [['#', 'b', 'c', 'Name'], [1, null, 3, 'Moth Example'], [2, null, 4, 'Quail Example']],
    ...more,
  };
  return write(
    Object.entries(sheets)
      .filter(([, data]) => data)
      .map(([sheet, data]) => ({ sheet, data: data.map((row) => row.map((v) => (v === null ? null : { value: v, type: typeof v === 'number' ? Number : String }))) })),
  ).toBuffer();
};
