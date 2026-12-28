import { BadRequestException, Injectable } from '@nestjs/common';
import { Workbook, CellValue } from 'exceljs';
import { parse } from 'csv-parse/sync';
import { fromBuffer, Entry } from 'yauzl';
import { validateSync } from 'class-validator';
import { CreateOrUpdateEmployeeDto } from '../dtos/create-or-update.dto';
import { Employee } from '../employee.entity';
import { DocumentType } from '@modules/access-control/common/utils/enums';
import { WorkerType } from '../employee-affiliation';
import { EmployeeEducationLevel, ReportedSex } from '../employee-demographics';

export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
export const MAX_IMPORT_ROWS = 10_000;
export const REQUIRED_HEADERS = [
  'first_name',
  'last_name',
  'type_document',
  'number_document',
  'date_birth',
  'sex',
  'schooling',
  'type_vinculation',
  'work_center',
  'position',
  'hire_date',
];
export const OPTIONAL_HEADERS = [
  'withdrawal_date',
  'email',
  'phone',
  'eps_name',
  'afp_name',
  'arl_name',
  'affiliation_checked_at',
];
export interface ImportInputRow {
  row_number: number;
  original: Record<string, string>;
}
const FORMULA = '[FÓRMULA NO ADMITIDA]';

export function normalizedImportName(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase();
}

@Injectable()
export class EmployeeImportFile {
  async parse(name: string, content: Buffer): Promise<ImportInputRow[]> {
    if (!content.length || content.length > MAX_IMPORT_BYTES) {
      throw new BadRequestException(
        'El archivo debe pesar entre 1 byte y 5 MB.',
      );
    }
    const extension = name.toLowerCase().split('.').pop();
    if (!['csv', 'xlsx'].includes(extension ?? '')) {
      throw new BadRequestException(
        'Formatos permitidos: CSV (.csv) y XLSX (.xlsx).',
      );
    }
    try {
      const records =
        extension === 'csv' ? this.csv(content) : await this.xlsx(content);
      return this.rows(records);
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      throw new BadRequestException(
        'El contenido del archivo no corresponde a un CSV UTF-8 o XLSX válido.',
      );
    }
  }

  private csv(content: Buffer): Array<{ number: number; cells: string[] }> {
    let source: string;
    try {
      source = new TextDecoder('utf-8', { fatal: true }).decode(content);
    } catch {
      throw new BadRequestException(
        'El archivo CSV debe estar codificado en UTF-8.',
      );
    }
    if (
      /\p{Cc}/u.test(source.replace(/[\t\r\n]/g, '')) ||
      source.trimStart().startsWith('<')
    ) {
      throw new BadRequestException(
        'El contenido no corresponde a un archivo CSV.',
      );
    }
    // csv-parse handles quoted delimiters, CRLF, BOM and embedded newlines.
    const records: unknown = parse(source, {
      bom: true,
      skip_empty_lines: true,
      relax_column_count: true,
      max_record_size: 64_000,
      info: true,
      raw: true,
    });
    if (!Array.isArray(records)) throw new BadRequestException('CSV inválido.');
    return records.map((item: unknown) => {
      if (
        typeof item !== 'object' ||
        item === null ||
        !('record' in item) ||
        !('info' in item) ||
        !('raw' in item) ||
        !isStringArray(item.record) ||
        typeof item.raw !== 'string' ||
        typeof item.info !== 'object' ||
        item.info === null ||
        !('lines' in item.info) ||
        typeof item.info.lines !== 'number'
      )
        throw new BadRequestException('CSV inválido.');
      return {
        number:
          item.info.lines -
          (item.raw
            .replace(/^(?:\r?\n)+/, '')
            .replace(/\r?\n$/, '')
            .match(/\n/g)?.length ?? 0),
        cells: item.record,
      };
    });
  }

  private async xlsx(
    content: Buffer,
  ): Promise<Array<{ number: number; cells: string[] }>> {
    await this.checkArchive(content);
    const book = new Workbook();
    await book.xlsx.load(
      content as unknown as Parameters<typeof book.xlsx.load>[0],
    );
    const sheet = book.worksheets[0];
    if (!sheet) throw new BadRequestException('El XLSX no contiene hojas.');
    if (sheet.rowCount > MAX_IMPORT_ROWS + 1 || sheet.columnCount > 50) {
      throw new BadRequestException(
        'El archivo admite hasta 10000 filas de datos y 50 columnas.',
      );
    }
    const records: Array<{ number: number; cells: string[] }> = [];
    sheet.eachRow({ includeEmpty: true }, (row, number) => {
      const cells: string[] = [];
      for (let col = 1; col <= sheet.columnCount; col++)
        cells.push(this.cellText(row.getCell(col).value));
      records.push({ number, cells });
    });
    return records;
  }

  private cellText(value: CellValue): string {
    if (value === null || value === undefined) return '';
    if (value instanceof Date) return value.toISOString().slice(0, 10);
    if (typeof value !== 'object') return String(value);
    if ('formula' in value || 'sharedFormula' in value) return FORMULA;
    if ('richText' in value)
      return value.richText.map((part) => part.text).join('');
    if ('hyperlink' in value) return value.text;
    return FORMULA;
  }

  private async checkArchive(content: Buffer): Promise<void> {
    if (content.readUInt16LE(0) !== 0x4b50)
      throw new BadRequestException('El contenido no es XLSX.');
    return new Promise((resolve, reject) => {
      fromBuffer(content, { lazyEntries: true }, (error, zip) => {
        if (error || !zip)
          return reject(new BadRequestException('El XLSX está dañado.'));
        let bytes = 0;
        let count = 0;
        const names = new Set<string>();
        const fail = () => {
          zip.close();
          reject(
            new BadRequestException(
              'XLSX no admitido: contiene macros, enlaces externos o excede los límites de seguridad.',
            ),
          );
        };
        zip.on('error', fail);
        zip.on('entry', (entry: Entry) => {
          bytes += entry.uncompressedSize;
          count++;
          names.add(entry.fileName);
          if (
            bytes > 30 * 1024 * 1024 ||
            count > 1000 ||
            entry.generalPurposeBitFlag & 1 ||
            /(?:vba|macro|externalLinks|embeddings|\.bin$|\.\.\/)/i.test(
              entry.fileName,
            )
          )
            return fail();
          // Inflate every entry through yauzl's size checks before ExcelJS sees it.
          zip.openReadStream(entry, (streamError, stream) => {
            if (streamError || !stream) return fail();
            const chunks: Buffer[] = [];
            stream.on('data', (chunk: Buffer) => {
              if (entry.fileName === '[Content_Types].xml') chunks.push(chunk);
            });
            stream.on('error', fail);
            stream.on('end', () => {
              if (
                /macroEnabled|vbaProject/i.test(
                  Buffer.concat(chunks).toString('utf8'),
                )
              )
                return fail();
              zip.readEntry();
            });
          });
        });
        zip.on('end', () =>
          names.has('xl/workbook.xml') && names.has('[Content_Types].xml')
            ? resolve()
            : fail(),
        );
        zip.readEntry();
      });
    });
  }

  private rows(
    records: Array<{ number: number; cells: string[] }>,
  ): ImportInputRow[] {
    const first = records[0];
    const headers = [...(first?.cells ?? [])];
    while (headers.at(-1) === '') headers.pop();
    const missing = REQUIRED_HEADERS.filter((key) => !headers.includes(key));
    if (missing.length)
      throw new BadRequestException(
        `Faltan columnas obligatorias: ${missing.join(', ')}. Los encabezados deben coincidir exactamente.`,
      );
    if (
      new Set(headers).size !== headers.length ||
      headers.some((header) => !header || /\p{Cc}/u.test(header))
    )
      throw new BadRequestException('Hay encabezados vacíos o repetidos.');
    if (headers.length > 50)
      throw new BadRequestException('Se admiten hasta 50 columnas.');
    const data = records
      .slice(1)
      .filter(({ cells }) => cells.some((cell) => cell.trim()));
    if (!data.length)
      throw new BadRequestException(
        'El archivo debe contener al menos una fila de datos.',
      );
    if (data.length > MAX_IMPORT_ROWS)
      throw new BadRequestException('Se admiten hasta 10000 filas de datos.');
    return data.map(({ number, cells }) => ({
      row_number: number,
      original: {
        ...Object.fromEntries(
          headers.map((header, index) => [
            header,
            (cells[index] ?? '').replaceAll('\u0000', '[CARÁCTER NULO]'),
          ]),
        ),
        ...(cells.some((cell) => cell.includes('\u0000')) ||
        cells.slice(headers.length).some(Boolean)
          ? {
              _file_error:
                'La fila contiene caracteres nulos o más valores que encabezados.',
            }
          : {}),
      },
    }));
  }
}

function isDate(value: string): boolean {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value
  );
}

function isStringArray(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.every((cell: unknown) => typeof cell === 'string')
  );
}

export function validateImportRow(original: Record<string, string>): {
  errors: string[];
  employee?: Partial<Employee>;
} {
  const value = Object.fromEntries(
    Object.entries(original).map(([key, cell]) => [key, cell.trim()]),
  );
  const errors: string[] = [];
  for (const key of REQUIRED_HEADERS)
    if (!value[key]) errors.push(`${key}: el valor es obligatorio.`);
  for (const [key, cell] of Object.entries(value)) {
    if (cell.includes(FORMULA)) errors.push(`${key}: no se admiten fórmulas.`);
    if (cell.length > 1000)
      errors.push(`${key}: el valor excede 1000 caracteres.`);
    if (cell.includes('\u0000'))
      errors.push(`${key}: contiene caracteres no admitidos.`);
  }
  if (value._file_error) errors.push(value._file_error);
  for (const key of [
    'date_birth',
    'hire_date',
    'withdrawal_date',
    'affiliation_checked_at',
  ]) {
    if (value[key] && !isDate(value[key]))
      errors.push(`${key}: usa una fecha válida YYYY-MM-DD.`);
  }
  if (value.date_birth > new Date().toISOString().slice(0, 10))
    errors.push('date_birth: no puede estar en el futuro.');
  if (value.date_birth >= value.hire_date)
    errors.push('date_birth: debe ser anterior a hire_date.');
  if (value.withdrawal_date && value.withdrawal_date < value.hire_date)
    errors.push('withdrawal_date: debe ser igual o posterior a hire_date.');
  for (const key of ['work_center', 'position'])
    if (value[key]?.length > 200) errors.push(`${key}: máximo 200 caracteres.`);
  if (value.first_name?.length > 100 || value.last_name?.length > 100)
    errors.push('Nombres y apellidos: máximo 100 caracteres.');
  if (value.number_document?.length > 20)
    errors.push('number_document: máximo 20 caracteres.');
  const dto = Object.assign(new CreateOrUpdateEmployeeDto(), {
    workCenterId: '00000000-0000-4000-8000-000000000000',
    firstName: value.first_name,
    lastName: value.last_name,
    documentType: value.type_document as DocumentType,
    documentNumber: value.number_document,
    workerType: value.type_vinculation as WorkerType,
    entryDate: value.hire_date,
    exitDate: value.withdrawal_date || null,
    birthDate: value.date_birth,
    reportedSex: value.sex as ReportedSex,
    educationLevel: value.schooling as EmployeeEducationLevel,
    email: value.email || null,
    phone: value.phone || null,
    epsName: value.eps_name || null,
    afpName: value.afp_name || null,
    arlName: value.arl_name || null,
    affiliationCheckedAt: value.affiliation_checked_at || null,
    isActive: !value.withdrawal_date,
  });
  for (const error of validateSync(dto))
    errors.push(...Object.values(error.constraints ?? {}));
  const employee: Partial<Employee> = { ...dto };
  delete employee.workCenterId;
  return errors.length
    ? { errors: [...new Set(errors)] }
    : { errors, employee };
}

type CsvValue = string | number | boolean | null | undefined;
export function reportCsv(headers: string[], rows: CsvValue[][]): Buffer {
  const escape = (value: CsvValue) => {
    let text = value === null || value === undefined ? '' : String(value);
    if (/^[\s]*[=+\-@\t\r\n]/.test(text)) text = `'${text}`;
    return `"${text.replace(/"/g, '""')}"`;
  };
  return Buffer.from(
    '\ufeff' +
      [headers, ...rows].map((row) => row.map(escape).join(',')).join('\r\n'),
    'utf8',
  );
}
