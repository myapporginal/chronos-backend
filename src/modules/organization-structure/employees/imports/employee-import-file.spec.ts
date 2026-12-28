import { Workbook } from 'exceljs';
import { describe, it, expect } from '@jest/globals';
import archiver from 'archiver';
import {
  EmployeeImportFile,
  REQUIRED_HEADERS,
  reportCsv,
  validateImportRow,
} from './employee-import-file';

const headers = REQUIRED_HEADERS.join(',');
const values = [
  'María',
  'Pérez',
  'CC',
  '0012345678',
  '1990-01-15',
  'female',
  'university',
  'employee',
  'Sede Norte',
  'Analista',
  '2025-01-01',
];

describe('Employee import files', () => {
  const parser = new EmployeeImportFile();
  it('preserves documents, quoted commas and physical row numbers in UTF-8 CSV', async () => {
    const quotedValues = [...values];
    quotedValues[9] = 'Analista, sénior';
    const rows = await parser.parse(
      'empleados.csv',
      Buffer.from(
        `${headers}\r\n\r\n${quotedValues.map((v) => `"${v}"`).join(',')}\r\n`,
      ),
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].row_number).toBe(3);
    expect(rows[0].original.number_document).toBe('0012345678');
    expect(rows[0].original.position).toBe('Analista, sénior');
    expect(validateImportRow(rows[0].original).errors).toEqual([]);
  });
  it('rejects unsupported, invalid UTF-8, missing headers and empty files before enqueueing', async () => {
    await expect(parser.parse('a.xls', Buffer.from(headers))).rejects.toThrow(
      /CSV|XLSX/,
    );
    await expect(
      parser.parse('a.csv', Buffer.from([0xff, 0xfe])),
    ).rejects.toThrow(/UTF-8/);
    await expect(
      parser.parse('a.csv', Buffer.from('first_name\nMaría')),
    ).rejects.toThrow(/last_name/);
    await expect(parser.parse('a.csv', Buffer.from(headers))).rejects.toThrow(
      /fila de datos/,
    );
    await expect(
      parser.parse(
        'a.csv',
        Buffer.from(`${headers},first_name\n${values.join(',')},Otro`),
      ),
    ).rejects.toThrow(/repetidos/);
  });
  it('reads only the first XLSX sheet and converts date cells to ISO dates', async () => {
    const book = new Workbook();
    const sheet = book.addWorksheet('Empleados');
    sheet.addRow(REQUIRED_HEADERS);
    sheet.addRow(values);
    sheet.getCell('E2').value = new Date('1990-01-15T00:00:00Z');
    book.addWorksheet('Ignorada').addRow(['invalid']);
    const rows = await parser.parse(
      'a.xlsx',
      Buffer.from(await book.xlsx.writeBuffer()),
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].original.date_birth).toBe('1990-01-15');
    await expect(
      parser.parse('fake.xlsx', Buffer.from(`${headers}\n${values.join(',')}`)),
    ).rejects.toThrow();
  });
  it('reports a formula as an invalid row without evaluating it', async () => {
    const book = new Workbook();
    const sheet = book.addWorksheet('Empleados');
    sheet.addRow(REQUIRED_HEADERS);
    sheet.addRow(values);
    sheet.getCell('A2').value = { formula: '1+1', result: 2 };
    const rows = await parser.parse(
      'a.xlsx',
      Buffer.from(await book.xlsx.writeBuffer()),
    );
    expect(validateImportRow(rows[0].original).errors.join(' ')).toMatch(
      /fórmulas/,
    );
  });

  it('rejects macro content disguised with an XLSX extension', async () => {
    const zip = archiver('zip');
    const chunks: Buffer[] = [];
    const completed = new Promise<Buffer>((resolve, reject) => {
      zip.on('data', (chunk: Buffer) => chunks.push(chunk));
      zip.on('end', () => resolve(Buffer.concat(chunks)));
      zip.on('error', reject);
    });
    zip.append(
      '<Types>application/vnd.ms-excel.sheet.macroEnabled.main+xml</Types>',
      { name: '[Content_Types].xml' },
    );
    zip.append('<workbook/>', { name: 'xl/workbook.xml' });
    await zip.finalize();
    await expect(
      parser.parse('disfrazado.xlsx', await completed),
    ).rejects.toThrow(/macros/);
  });
  it('treats withdrawal as inactive, validates real dates and keeps optional values optional', () => {
    const row = Object.fromEntries(
      REQUIRED_HEADERS.map((key, i) => [key, values[i]]),
    );
    expect(validateImportRow(row).employee?.isActive).toBe(true);
    expect(
      validateImportRow({ ...row, withdrawal_date: '2025-02-01' }).employee
        ?.isActive,
    ).toBe(false);
    expect(
      validateImportRow({ ...row, date_birth: '1990-02-30' }).errors.join(' '),
    ).toMatch(/date_birth/);
    expect(
      validateImportRow({ ...row, withdrawal_date: '2024-12-01' }).errors.join(
        ' ',
      ),
    ).toMatch(/withdrawal_date/);
  });
  it('escapes CSV cells and neutralizes spreadsheet formulas in downloaded reports', () => {
    expect(reportCsv(['name'], [['=HYPERLINK("evil")']]).toString()).toContain(
      "'=",
    );
    expect(reportCsv(['name'], [['a,b']]).toString()).toContain('"a,b"');
  });
});
