import Papa from 'papaparse';
import { stripEmojis } from './fichaValidation';
import {
  isoFromFlexibleDate,
  normalizeAccountingTextKey,
  normalizeCurrencyCode,
  parseAccountingAmount,
  parseFlexibleAccountingDate,
} from './accountingLedger';

// ---------------------------------------------------------------------------
// Minimal Pure-Browser OOXML (.xlsx) Reader & Writer (zero extra npm deps)
// ---------------------------------------------------------------------------

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let j = 0; j < 8; j += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    c = CRC32_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function escapeXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function colIndexToLetter(index) {
  let n = index + 1;
  let result = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    result = String.fromCharCode(65 + rem) + result;
    n = Math.floor((n - 1) / 26);
  }
  return result;
}

function colLetterToIndex(letters) {
  let col = 0;
  const upper = String(letters || '').toUpperCase();
  for (let i = 0; i < upper.length; i += 1) {
    col = col * 26 + (upper.charCodeAt(i) - 64);
  }
  return Math.max(0, col - 1);
}

function buildStoredZip(files) {
  const encoder = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  files.forEach(({ name, content }) => {
    const nameBytes = encoder.encode(name);
    const dataBytes =
      content instanceof Uint8Array ? content : encoder.encode(String(content));
    const crc = crc32(dataBytes);

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // UTF-8
    lv.setUint16(8, 0, true); // STORE
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, dataBytes);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + dataBytes.length;
  });

  const centralSize = centralParts.reduce((acc, p) => acc + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  return new Blob([...localParts, ...centralParts, eocd], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

function buildWorksheetXml(columns, rows) {
  const headerCells = columns
    .map((col, cIdx) => {
      const ref = `${colIndexToLetter(cIdx)}1`;
      return `<c r="${ref}" t="inlineStr"><is><t>${escapeXml(
        col.header || col.label || col.key
      )}</t></is></c>`;
    })
    .join('');

  const dataRowsXml = rows
    .map((row, rIdx) => {
      const excelRowNum = rIdx + 2;
      const cellsXml = columns
        .map((col, cIdx) => {
          const ref = `${colIndexToLetter(cIdx)}${excelRowNum}`;
          const rawVal = Array.isArray(row) ? row[cIdx] : row?.[col.key];
          if (typeof rawVal === 'number' && Number.isFinite(rawVal)) {
            return `<c r="${ref}"><v>${rawVal}</v></c>`;
          }
          const strVal = stripEmojis(String(rawVal ?? '')).trim();
          return `<c r="${ref}" t="inlineStr"><is><t>${escapeXml(
            strVal
          )}</t></is></c>`;
        })
        .join('');
      return `<row r="${excelRowNum}">${cellsXml}</row>`;
    })
    .join('');

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>
    <row r="1">${headerCells}</row>
    ${dataRowsXml}
  </sheetData>
</worksheet>`;
}

export function buildXlsxBlob({ sheetName = 'Dados', columns = [], rows = [] }) {
  const safeSheetName = stripEmojis(String(sheetName || 'Dados'))
    .replace(/[\\/?*[\]:]/g, '')
    .slice(0, 31) || 'Dados';

  const files = [
    {
      name: '[Content_Types].xml',
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
</Types>`,
    },
    {
      name: '_rels/.rels',
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`,
    },
    {
      name: 'xl/workbook.xml',
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="${escapeXml(safeSheetName)}" sheetId="1" r:id="rId1"/>
  </sheets>
</workbook>`,
    },
    {
      name: 'xl/_rels/workbook.xml.rels',
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
</Relationships>`,
    },
    {
      name: 'xl/worksheets/sheet1.xml',
      content: buildWorksheetXml(columns, rows),
    },
  ];

  return buildStoredZip(files);
}

async function inflateRawBytes(compressedBytes) {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error(
      'Este navegador não suporta descompressão .xlsx nativa. Utilize CSV ou atualize o navegador.'
    );
  }
  const stream = new Blob([compressedBytes])
    .stream()
    .pipeThrough(new DecompressionStream('deflate-raw'));
  const ab = await new Response(stream).arrayBuffer();
  return new Uint8Array(ab);
}

async function extractZipEntries(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  const view = new DataView(arrayBuffer);

  // Locate End of Central Directory (0x06054b50)
  let eocdOffset = -1;
  const minOffset = Math.max(0, bytes.length - 65557);
  for (let i = bytes.length - 22; i >= minOffset; i -= 1) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    throw new Error('Arquivo .xlsx inválido ou corrompido.');
  }

  const totalEntries = view.getUint16(eocdOffset + 10, true);
  const cdOffset = view.getUint32(eocdOffset + 16, true);

  const decoder = new TextDecoder('utf-8');
  const entries = new Map();
  let ptr = cdOffset;

  for (let i = 0; i < totalEntries; i += 1) {
    if (view.getUint32(ptr, true) !== 0x02014b50) break;
    const compressionMethod = view.getUint16(ptr + 10, true);
    const compressedSize = view.getUint32(ptr + 20, true);
    const nameLen = view.getUint16(ptr + 28, true);
    const extraLen = view.getUint16(ptr + 30, true);
    const commentLen = view.getUint16(ptr + 32, true);
    const localHeaderOffset = view.getUint32(ptr + 42, true);

    const fileName = decoder.decode(bytes.slice(ptr + 46, ptr + 46 + nameLen));
    ptr += 46 + nameLen + extraLen + commentLen;

    const localNameLen = view.getUint16(localHeaderOffset + 26, true);
    const localExtraLen = view.getUint16(localHeaderOffset + 28, true);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    const slice = bytes.slice(dataStart, dataStart + compressedSize);

    let rawData = slice;
    if (compressionMethod === 8) {
      rawData = await inflateRawBytes(slice);
    } else if (compressionMethod !== 0) {
      continue;
    }
    entries.set(fileName, decoder.decode(rawData));
  }

  return entries;
}

export async function parseXlsxArrayBuffer(arrayBuffer) {
  const entries = await extractZipEntries(arrayBuffer);
  const parser = new DOMParser();

  // Shared strings
  const sharedStrings = [];
  const ssXml = entries.get('xl/sharedStrings.xml');
  if (ssXml) {
    const ssDoc = parser.parseFromString(ssXml, 'application/xml');
    const siNodes = ssDoc.getElementsByTagName('si');
    for (let i = 0; i < siNodes.length; i += 1) {
      const tNodes = siNodes[i].getElementsByTagName('t');
      let text = '';
      for (let j = 0; j < tNodes.length; j += 1) {
        text += tNodes[j].textContent || '';
      }
      sharedStrings.push(text);
    }
  }

  // First worksheet
  const sheetXml =
    entries.get('xl/worksheets/sheet1.xml') ||
    Array.from(entries.entries()).find(([name]) =>
      /^xl\/worksheets\/sheet\d+\.xml$/i.test(name)
    )?.[1];

  if (!sheetXml) {
    throw new Error('Nenhuma planilha encontrada no arquivo .xlsx.');
  }

  const sheetDoc = parser.parseFromString(sheetXml, 'application/xml');
  const rowNodes = sheetDoc.getElementsByTagName('row');
  const matrix = [];

  for (let r = 0; r < rowNodes.length; r += 1) {
    const rowArr = [];
    const cells = rowNodes[r].getElementsByTagName('c');
    for (let c = 0; c < cells.length; c += 1) {
      const cell = cells[c];
      const ref = cell.getAttribute('r') || '';
      const colMatch = /^([A-Z]+)/i.exec(ref);
      const colIdx = colMatch ? colLetterToIndex(colMatch[1]) : c;
      const typeAttr = cell.getAttribute('t') || '';

      let value = '';
      if (typeAttr === 'inlineStr') {
        const tNode = cell.getElementsByTagName('t')[0];
        value = tNode?.textContent || '';
      } else {
        const vNode = cell.getElementsByTagName('v')[0];
        const raw = vNode?.textContent ?? '';
        if (typeAttr === 's') {
          const idx = Number.parseInt(raw, 10);
          value = Number.isFinite(idx) ? sharedStrings[idx] ?? '' : '';
        } else {
          value = raw;
        }
      }
      rowArr[colIdx] = stripEmojis(String(value ?? '')).trim();
    }
    if (rowArr.some((cellVal) => String(cellVal ?? '').trim() !== '')) {
      matrix.push(rowArr);
    }
  }

  if (matrix.length === 0) {
    return { headers: [], rows: [] };
  }

  const headers = matrix[0].map((h, idx) =>
    String(h || '').trim() || `Coluna ${idx + 1}`
  );
  const rows = matrix.slice(1).map((rowArr) => {
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = rowArr[idx] !== undefined ? String(rowArr[idx]) : '';
    });
    return obj;
  });

  return { headers, rows };
}

export async function parseSpreadsheetFile(file) {
  if (!file) throw new Error('Nenhum arquivo selecionado.');
  const fileName = String(file.name || '').toLowerCase();

  if (fileName.endsWith('.xlsx')) {
    const buffer = await file.arrayBuffer();
    return parseXlsxArrayBuffer(buffer);
  }

  if (fileName.endsWith('.csv') || fileName.endsWith('.tsv') || fileName.endsWith('.txt')) {
    const text = await file.text();
    const parsed = Papa.parse(text, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => stripEmojis(String(h || '').replace(/^\uFEFF/, '')).trim(),
    });
    const headers = Array.isArray(parsed.meta?.fields) ? parsed.meta.fields : [];
    const rows = (Array.isArray(parsed.data) ? parsed.data : []).map((row) => {
      const clean = {};
      headers.forEach((h) => {
        clean[h] = stripEmojis(String(row?.[h] ?? '')).trim();
      });
      return clean;
    });
    return { headers, rows };
  }

  throw new Error('Formato não suportado. Envie um arquivo .xlsx ou .csv.');
}

// ---------------------------------------------------------------------------
// Import Schemas, Column Mapping & Row-Level Validation
// ---------------------------------------------------------------------------

export const IMPORT_SCHEMAS = {
  entradas: {
    label: 'Entradas',
    filenameBase: 'modelo-importacao-entradas',
    fields: [
      { key: 'ignore', label: 'Ignorar coluna', required: false },
      { key: 'category', label: 'Categoria *', required: true, aliases: ['categoria', 'category'] },
      { key: 'subCategory', label: 'Subcategoria', required: false, aliases: ['subcategoria', 'sub categoria', 'subcategory'] },
      { key: 'description', label: 'Descrição *', required: true, aliases: ['descricao', 'description', 'historico'] },
      { key: 'clientName', label: 'Cliente', required: false, aliases: ['cliente', 'client', 'pagador'] },
      { key: 'talentName', label: 'Talento', required: false, aliases: ['talento', 'modelo', 'talent'] },
      { key: 'amountBilled', label: 'Valor Faturado *', required: true, aliases: ['valor faturado', 'valor', 'amount', 'montante', 'bruto'] },
      { key: 'amountSettled', label: 'Recebido', required: false, aliases: ['recebido', 'valor recebido', 'pago'] },
      { key: 'currency', label: 'Moeda', required: false, aliases: ['moeda', 'currency'] },
      { key: 'referenceDate', label: 'Data de Referência *', required: true, aliases: ['data de referencia', 'data', 'referencia', 'date'] },
      { key: 'dueDate', label: 'Vencimento', required: false, aliases: ['vencimento', 'data de vencimento', 'due'] },
      { key: 'paymentDate', label: 'Dt. Pagamento', required: false, aliases: ['dt. pagamento', 'data pagamento', 'pagamento'] },
      { key: 'paymentMethod', label: 'Método', required: false, aliases: ['metodo', 'forma pagamento', 'method'] },
      { key: 'accountName', label: 'Conta Bancária', required: false, aliases: ['conta bancaria', 'conta', 'banco'] },
      { key: 'status', label: 'Status', required: false, aliases: ['status', 'situacao'] },
      { key: 'invoiceNumber', label: 'Invoice / NF', required: false, aliases: ['invoice', 'nf', 'fatura'] },
    ],
    sampleRows: [
      {
        Categoria: 'Cachê',
        Subcategoria: 'Campanha',
        Descrição: 'Campanha Verão 2026',
        Cliente: 'Marca Exemplo',
        Talento: 'Helena Valente',
        'Valor Faturado': '4500.00',
        Recebido: '4500.00',
        Moeda: 'BRL',
        'Data de Referência': '15/10/2026',
        Vencimento: '30/10/2026',
        'Dt. Pagamento': '28/10/2026',
        Método: 'PIX',
        'Conta Bancária': 'Conta Principal — Évora Models',
        Status: 'Pago',
        'Invoice / NF': 'INV-2026-01',
      },
    ],
  },
  saidas: {
    label: 'Saídas',
    filenameBase: 'modelo-importacao-saidas',
    fields: [
      { key: 'ignore', label: 'Ignorar coluna', required: false },
      { key: 'category', label: 'Categoria *', required: true, aliases: ['categoria', 'category'] },
      { key: 'subCategory', label: 'Subcategoria', required: false, aliases: ['subcategoria', 'sub categoria', 'subcategory'] },
      { key: 'description', label: 'Descrição *', required: true, aliases: ['descricao', 'description', 'historico'] },
      { key: 'clientName', label: 'Fornecedor / Cliente', required: false, aliases: ['fornecedor', 'cliente', 'beneficiario'] },
      { key: 'talentName', label: 'Talento', required: false, aliases: ['talento', 'modelo', 'talent'] },
      { key: 'amountBilled', label: 'Valor Faturado *', required: true, aliases: ['valor faturado', 'valor', 'amount', 'montante'] },
      { key: 'amountSettled', label: 'Pago', required: false, aliases: ['pago', 'valor pago'] },
      { key: 'currency', label: 'Moeda', required: false, aliases: ['moeda', 'currency'] },
      { key: 'referenceDate', label: 'Data de Referência *', required: true, aliases: ['data de referencia', 'data', 'referencia', 'date'] },
      { key: 'dueDate', label: 'Vencimento', required: false, aliases: ['vencimento', 'data de vencimento', 'due'] },
      { key: 'paymentDate', label: 'Dt. Pagamento', required: false, aliases: ['dt. pagamento', 'data pagamento', 'pagamento'] },
      { key: 'paymentMethod', label: 'Método', required: false, aliases: ['metodo', 'forma pagamento', 'method'] },
      { key: 'accountName', label: 'Conta Bancária', required: false, aliases: ['conta bancaria', 'conta', 'banco'] },
      { key: 'status', label: 'Status', required: false, aliases: ['status', 'situacao'] },
    ],
    sampleRows: [
      {
        Categoria: 'Repasse Talento',
        Subcategoria: 'Cachê',
        Descrição: 'Repasse Campanha Verão',
        'Fornecedor / Cliente': 'Évora Models',
        Talento: 'Helena Valente',
        'Valor Faturado': '3600.00',
        Pago: '3600.00',
        Moeda: 'BRL',
        'Data de Referência': '28/10/2026',
        Vencimento: '30/10/2026',
        'Dt. Pagamento': '29/10/2026',
        Método: 'PIX',
        'Conta Bancária': 'Conta Principal — Évora Models',
        Status: 'Pago',
      },
    ],
  },
  'extratos-bancarios': {
    label: 'Extratos Bancários',
    filenameBase: 'modelo-importacao-extrato-bancario',
    fields: [
      { key: 'ignore', label: 'Ignorar coluna', required: false },
      { key: 'referenceDate', label: 'Data *', required: true, aliases: ['data', 'date', 'dt'] },
      { key: 'description', label: 'Descrição *', required: true, aliases: ['descricao', 'historico', 'description', 'lancamento'] },
      { key: 'category', label: 'Categoria', required: false, aliases: ['categoria', 'category'] },
      { key: 'subCategory', label: 'Subcategoria', required: false, aliases: ['subcategoria', 'sub categoria'] },
      { key: 'clientName', label: 'Cliente / Fornecedor', required: false, aliases: ['cliente', 'fornecedor', 'favorecido'] },
      { key: 'paymentMethod', label: 'Método', required: false, aliases: ['metodo', 'forma'] },
      { key: 'credit', label: 'Crédito', required: false, aliases: ['credito', 'entrada', 'credit'] },
      { key: 'debit', label: 'Débito', required: false, aliases: ['debito', 'saida', 'debit'] },
      { key: 'amount', label: 'Valor (Sinal +/-)', required: false, aliases: ['valor', 'montante', 'amount'] },
      { key: 'currency', label: 'Moeda', required: false, aliases: ['moeda', 'currency'] },
      { key: 'accountName', label: 'Conta Bancária', required: false, aliases: ['conta', 'conta bancaria', 'banco'] },
      { key: 'notes', label: 'Notas', required: false, aliases: ['notas', 'observacoes'] },
    ],
    sampleRows: [
      {
        Data: '15/10/2026',
        Descrição: 'Recebimento Campanha XYZ',
        Categoria: 'Campanha',
        Subcategoria: 'Padrão',
        'Cliente / Fornecedor': 'Cliente XYZ',
        Método: 'PIX',
        Crédito: '5000.00',
        Débito: '0.00',
        Moeda: 'BRL',
        'Conta Bancária': 'Conta Principal — Évora Models',
        Notas: 'Conciliado',
      },
    ],
  },
  'extratos-talentos': {
    label: 'Extratos Talentos',
    filenameBase: 'modelo-importacao-extrato-talento',
    fields: [
      { key: 'ignore', label: 'Ignorar coluna', required: false },
      { key: 'talentName', label: 'Talento *', required: true, aliases: ['talento', 'nome', 'modelo', 'talent'] },
      { key: 'periodLabel', label: 'Período', required: false, aliases: ['periodo', 'mes', 'period'] },
      { key: 'currency', label: 'Moeda', required: false, aliases: ['moeda', 'currency'] },
      { key: 'initialBalance', label: 'Saldo Inicial', required: false, aliases: ['saldo inicial', 'inicial'] },
      { key: 'otherIncomes', label: 'Outras Entradas', required: false, aliases: ['outras entradas', 'extras'] },
      { key: 'taxAmount', label: 'Imposto', required: false, aliases: ['imposto', 'taxa', 'tax'] },
      { key: 'directTalent', label: 'Direct Talent', required: false, aliases: ['direct talent', 'direto'] },
      { key: 'notes', label: 'Notas', required: false, aliases: ['notas', 'observacoes'] },
    ],
    sampleRows: [
      {
        Talento: 'Helena Valente',
        Período: 'Out/2026',
        Moeda: 'BRL',
        'Saldo Inicial': '0.00',
        'Outras Entradas': '500.00',
        Imposto: '150.00',
        'Direct Talent': '0.00',
        Notas: 'Fechamento mensal',
      },
    ],
  },
};

export function autoMapImportColumns(headers = [], targetType = 'entradas') {
  const schema = IMPORT_SCHEMAS[targetType] || IMPORT_SCHEMAS.entradas;
  const mapping = {};
  const claimed = new Set();

  headers.forEach((header) => {
    const clean = normalizeAccountingTextKey(header);
    let matched = 'ignore';

    for (const field of schema.fields) {
      if (field.key === 'ignore' || claimed.has(field.key)) continue;
      if ((field.aliases || []).some((a) => clean === a)) {
        matched = field.key;
        break;
      }
    }

    if (matched === 'ignore') {
      for (const field of schema.fields) {
        if (field.key === 'ignore' || claimed.has(field.key)) continue;
        if ((field.aliases || []).some((a) => clean.includes(a))) {
          matched = field.key;
          break;
        }
      }
    }

    if (matched !== 'ignore') claimed.add(matched);
    mapping[header] = matched;
  });

  return mapping;
}

export function validateImportRows(
  targetType,
  rawRows = [],
  columnMap = {},
  { accounts = [], talents = [] } = {}
) {
  const accountsByName = new Map();
  (Array.isArray(accounts) ? accounts : []).forEach((acc) => {
    if (acc?.name) {
      accountsByName.set(normalizeAccountingTextKey(acc.name), acc);
    }
  });

  const talentsByName = new Map();
  (Array.isArray(talents) ? talents : []).forEach((t) => {
    const name =
      t?.stageName ||
      t?.personal?.stageName ||
      t?.fullName ||
      t?.personal?.fullName ||
      '';
    if (name) {
      talentsByName.set(normalizeAccountingTextKey(name), { id: t.id, name });
    }
  });

  const reverseMap = {};
  Object.entries(columnMap).forEach(([header, targetKey]) => {
    if (targetKey && targetKey !== 'ignore' && !reverseMap[targetKey]) {
      reverseMap[targetKey] = header;
    }
  });

  const getCell = (row, key) => {
    const col = reverseMap[key];
    if (!col) return '';
    return stripEmojis(String(row?.[col] ?? '')).trim();
  };

  return rawRows.map((rawRow, idx) => {
    const errors = [];
    const rowNumber = idx + 2;

    if (targetType === 'extratos-talentos') {
      const talentName = getCell(rawRow, 'talentName');
      if (!talentName) errors.push('Talento obrigatório');

      const matchedTalent = talentName
        ? talentsByName.get(normalizeAccountingTextKey(talentName))
        : null;

      const payload = {
        talentId: matchedTalent?.id || '',
        talentName: matchedTalent?.name || talentName,
        periodLabel: getCell(rawRow, 'periodLabel') || 'Período atual',
        currency: normalizeCurrencyCode(getCell(rawRow, 'currency') || 'BRL'),
        initialBalance: parseAccountingAmount(getCell(rawRow, 'initialBalance'), {
          allowNegative: true,
        }),
        otherIncomes: parseAccountingAmount(getCell(rawRow, 'otherIncomes')),
        taxAmount: parseAccountingAmount(getCell(rawRow, 'taxAmount')),
        directTalent: parseAccountingAmount(getCell(rawRow, 'directTalent')),
        notes: getCell(rawRow, 'notes'),
      };

      return {
        rowNumber,
        rawRow,
        payload,
        errors,
        isValid: errors.length === 0,
      };
    }

    // Entries: entradas, saidas, or extratos-bancarios
    const refRaw = getCell(rawRow, 'referenceDate');
    const refDate = parseFlexibleAccountingDate(refRaw);
    if (!refDate) errors.push('Data inválida');

    const description = getCell(rawRow, 'description');
    const category = getCell(rawRow, 'category') || 'Outros';
    if (!description && targetType === 'extratos-bancarios') {
      errors.push('Descrição obrigatória');
    }
    if (!category && (targetType === 'entradas' || targetType === 'saidas')) {
      errors.push('Categoria obrigatória');
    }

    let type = targetType === 'saidas' ? 'saida' : 'entrada';
    let amountBilled = 0;
    let amountSettled = 0;

    if (targetType === 'extratos-bancarios') {
      const creditVal = parseAccountingAmount(getCell(rawRow, 'credit'));
      const debitVal = parseAccountingAmount(getCell(rawRow, 'debit'));
      const signedVal = parseAccountingAmount(getCell(rawRow, 'amount'), {
        allowNegative: true,
      });

      if (creditVal > 0 && debitVal > 0) {
        errors.push('Informe Crédito ou Débito (não ambos)');
      } else if (creditVal > 0) {
        type = 'entrada';
        amountBilled = creditVal;
        amountSettled = creditVal;
      } else if (debitVal > 0) {
        type = 'saida';
        amountBilled = debitVal;
        amountSettled = debitVal;
      } else if (signedVal !== 0) {
        type = signedVal >= 0 ? 'entrada' : 'saida';
        amountBilled = Math.abs(signedVal);
        amountSettled = Math.abs(signedVal);
      } else {
        errors.push('Valor (Crédito/Débito) deve ser maior que zero');
      }
    } else {
      amountBilled = parseAccountingAmount(getCell(rawRow, 'amountBilled'));
      amountSettled = parseAccountingAmount(getCell(rawRow, 'amountSettled'));
      if (amountBilled <= 0) {
        errors.push('Valor faturado deve ser maior que zero');
      }
    }

    const accountNameInput = getCell(rawRow, 'accountName');
    const matchedAcc = accountNameInput
      ? accountsByName.get(normalizeAccountingTextKey(accountNameInput))
      : accounts[0] || null;

    const talentNameInput = getCell(rawRow, 'talentName');
    const matchedTalent = talentNameInput
      ? talentsByName.get(normalizeAccountingTextKey(talentNameInput))
      : null;

    const statusRaw = getCell(rawRow, 'status');
    const effectiveStatus =
      statusRaw ||
      (targetType === 'extratos-bancarios' || amountSettled >= amountBilled
        ? 'Pago'
        : 'Pendente');

    const payload = {
      type,
      category,
      subCategory: getCell(rawRow, 'subCategory') || 'Padrão',
      description: description || category,
      clientName: getCell(rawRow, 'clientName'),
      talentId: matchedTalent?.id || '',
      talentName: matchedTalent?.name || talentNameInput,
      amountBilled,
      amountSettled,
      currency: normalizeCurrencyCode(getCell(rawRow, 'currency') || 'BRL'),
      referenceDate: isoFromFlexibleDate(refDate),
      dueDate: isoFromFlexibleDate(getCell(rawRow, 'dueDate')),
      paymentDate:
        isoFromFlexibleDate(getCell(rawRow, 'paymentDate')) ||
        (effectiveStatus === 'Pago' ? isoFromFlexibleDate(refDate) : ''),
      paymentMethod: getCell(rawRow, 'paymentMethod') || 'Transferência Bancária',
      accountId: matchedAcc?.id || 'default-account',
      accountName: matchedAcc?.name || accountNameInput || 'Conta Principal — Évora Models',
      invoiceNumber: getCell(rawRow, 'invoiceNumber'),
      status: effectiveStatus,
      notes: getCell(rawRow, 'notes'),
      reconciled: targetType === 'extratos-bancarios',
    };

    return {
      rowNumber,
      rawRow,
      payload,
      errors,
      isValid: errors.length === 0,
    };
  });
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadImportTemplate(targetType = 'entradas', format = 'xlsx') {
  const schema = IMPORT_SCHEMAS[targetType] || IMPORT_SCHEMAS.entradas;
  const sample = schema.sampleRows[0] || {};
  const headers = Object.keys(sample);

  if (format === 'csv') {
    const escapeCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv =
      '\uFEFF' +
      [
        headers.map(escapeCell).join(','),
        ...schema.sampleRows.map((row) =>
          headers.map((h) => escapeCell(row[h])).join(',')
        ),
      ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    triggerDownload(blob, `${schema.filenameBase}.csv`);
    return;
  }

  const columns = headers.map((h) => ({ key: h, header: h }));
  const blob = buildXlsxBlob({
    sheetName: schema.label,
    columns,
    rows: schema.sampleRows,
  });
  triggerDownload(blob, `${schema.filenameBase}.xlsx`);
}

export function exportFilteredAccountingToXlsx({
  filename = 'contabilidade-evora.xlsx',
  sheetName = 'Contabilidade',
  columns = [],
  rows = [],
}) {
  const blob = buildXlsxBlob({ sheetName, columns, rows });
  triggerDownload(blob, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
}
